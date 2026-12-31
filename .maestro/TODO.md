# Yapılacak testler

Tek liste burası. Test oturumuna buradan başla; biten maddeyi işaretle (tarih ve sonuçla), yeni eksik çıkınca ekle.
Nasıl çalıştırılır: `CLAUDE.md` (bu klasörde). Sunucu kurallarının testleri `pt-server`'da (`./gradlew test`).

## Sıradaki oturum (2026-12-30'da istendi)

Grup dersi (`feature/grup-dersi`); senaryo yaz ve telefonda çalıştır:
- [x] Dersi düzenleme (senaryo: `gym-class-edit.sh`; telefonda geçti 2026-12-31)
- [x] Dersi iptal etme (katılanda görünmesi ve bildirim) (senaryo: `gym-class-edit.sh`; telefonda geçti 2026-12-31)
- [x] Haftalık tekrar: "Yalnızca bu ders" / "Bu ve sonrakiler" (düzenleme ve iptal) (senaryo: `gym-class-edit.sh`; telefonda geçti 2026-12-31)
- [x] Yöneticinin ders açıp hocayı seçmesi (senaryo: `gym-manager-class.sh`; telefonda geçti 2026-12-31)

Yeniden çalıştır (`sql/` dosyaları değiştikten sonra çalışmadı):
- [ ] `workout.sh`
- [ ] `student.sh`
- [ ] `all.sh` (bütün senaryolar): testlerden sonra zil, ölçüm ekleme sayfası, antrenman gelişimi, "+1 ders" ve Salon başlığı değişti

## Canlıya almadan önce

- [ ] `main`'deki (eski) uygulama + yeni sunucu: `main`'deki senaryolar, yerelde
- [ ] EAS derlemesinde Firebase girişi: şifre, "Şifremi unuttum", e-posta doğrulama
- [ ] EAS derlemesinde push bildirimi ve bildirime dokununca açılan ekran
- [ ] Dalda yeni geçiş dosyası eklendiyse canlı yedeğin kopyasında tekrar dene (son deneme 2026-12-29: V34 -> V46 geçti)

## Henüz test edilmeyenler

Salon:
- [ ] Paketi başka hocaya aktarma
- [ ] Yöneticinin hoca ve öğrenci çıkarması; üyenin salondan ayrılması
- [ ] İkinci şube: şube seçimi, hoca koduyla birden fazla şubeye bağlanma
- [ ] "Üyelere duyur" bildirimi ve "Salon duyuruları"nı kapatma
- [ ] Yöneticinin sağlık formu, ölçüm ve antrenmanı görememesi (ekranda; sunucuda testli)
- [ ] "Özel öğrencim" (ekranda; sunucuda testli)
- [ ] Yönetici davet etme ve yetkisi; şube kapatma ve geri açma; salon bilgileri
- [ ] Raporlar, yönetici takvimi ve süzgeçleri, öğrenci süzgeçleri, profil geçişi (elle bakmak yeter)
- [ ] Hoca notu, bildirimler ekranı (elle)

Ders ve takvim:
- [ ] Ortak derse sonradan öğrenci ekleme ve çıkarma; ortak derste yoklama
- [ ] Saat değişikliğini öğrencinin istemesi ve reddedilmesi
- [ ] Dolu saatleri paylaşma; kapalı gün ve saatin öğrencide seçilememesi
- [ ] "Ders yapıldı mı?" sorusunda "Vazgeç"

Antrenman ve program:
- [ ] "Set girebilsin: Haber ver"
- [ ] Derse özel egzersiz ekleme, çıkarma, sıra değiştirme; programsız antrenman
- [ ] Kaydedilmemiş set taslağı uyarısı
- [ ] Program düzenleyip gelecek dersleri güncelleme; program silme
- [ ] "Programı öğrenci görebilsin" izni
- [ ] Egzersiz etiketleri, kendi egzersizi, süreli egzersiz

Paket, ölçüm, sağlık:
- [ ] Paket geçmişi; "Hakka işlenmemiş dersler"
- [ ] Çevre ve deri kıvrımı ölçümleri, grafikler, ölçüm silme
- [ ] PAR-Q formunu değişiklikle yeniden doldurma

Hesap ve diğer:
- [ ] Birden fazla hoca; hocanın başka hocaya öğrenci olması
- [ ] Profil düzenleme, bildirim ayarları, "Güncelleme gerekli" ekranı
- [ ] Hatalı değer girişi (geçersiz ölçüm, paket sayısı)
- [ ] iOS, açık tema, büyük yazı

Testlerden sonra eklenen özellikler (senaryosu yok):
- [ ] Beslenme: hedef sihirbazı, yemek ekleme, hocanın onayı ve görünümü
- [x] Kişisel antrenman: ekleme, "Yaptım", hocanın izinli görünümü (senaryo: `personal.sh`; telefonda geçti 2026-12-31)
- [ ] Egzersizde Tekrar / Süre seçimi

## Test sırasında bulunan açık sorunlar

- Davet linkiyle açılan ekranda hocanın adı yok.
- Bekleyen davet hesaba bağlı değil: linki açıp giriş yapılmazsa sonraki giren hesaba davet ekranı açılır (koddan; denenmedi).
- Profil'de "E-postayla davet al" açıklaması A10'da kesiliyor.
