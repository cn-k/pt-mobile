# Telefon testleri (Maestro)

Uygulamayı telefonda senin yerine kullanıp ekranı kontrol eder. Token harcamaz. Canlı veriye dokunmaz: geçici bir sunucu ve veritabanı açar, bitince siler.

## İlk kurulum (bir kez)

- Mac: `brew install mobile-dev-inc/tap/maestro` ve `brew install --cask android-platform-tools`; Docker Desktop.
- Java: Maestro için 17, sunucu için 21 (sdkman; yollar `run.sh` içinde, `MAESTRO_JAVA_HOME` / `SERVER_JAVA_HOME` ile değiştirilir).
- `pt-server` yeri `../../java/pt-server` (`SERVER_DIR` ile değiştirilir). Mac ağ arayüzü `en0`.
- Telefon: Expo Go kurulu, Geliştirici seçenekleri > Kablosuz hata ayıklama açık. İlk bağlantıda "Eşleştirme koduyla cihaz eşleştir", sonra Mac'te `adb pair IP:PORT`.
- Docker diski doluysa veritabanı yine açılır (bellekte), ama imaj indirilemez.

## Çalıştırmadan önce

- Docker açık.
- Telefon kilitsiz, Mac ile aynı Wi-Fi'da, `adb devices` listesinde (yoksa `adb connect IP:PORT`).
- Test sürerken telefona dokunma.

## Komutlar

Depo kökünden:

```bash
.maestro/all.sh                              # hepsi (tahminen 1,5 saat; telefon kilitsiz kalmalı)
.maestro/run.sh .maestro/lesson.yaml         # tek test
.maestro/workout.sh                          # set girişi, gelişim, gelmeme kuralı
.maestro/auto.sh                             # otomatik antrenman
.maestro/student.sh                          # öğrenci tarafı: aşağıdaki üçü birden
```

## Ana testler

| Dosya | Konu | Telefonda |
|---|---|---|
| `smoke.yaml` | Kayıt, sekmeler, çıkış | Geçti |
| `lesson.yaml` | Davet, ders isteği, onay | Geçti |
| `program.yaml` | Program, paket, antrenman | Geçti |
| `measurement.yaml` | Ölçümler | Geçti |
| `account.yaml` | Geri bildirim, davet, çalışma saatleri, hesap silme | Geçti |
| `change.yaml` | Sağlık formu, saat değiştirme, iptal | Geçti |
| `group.yaml` | Grup dersi | Geçti |

## `workout.sh`

Ders saati gelmeden set girilemediği için, adımların arasında SQL ile dersin saati değiştirilir:

1. `program.yaml`: program ve ders hazırlanır.
2. `sql/lesson-in-progress.sql`: ders "şu an sürüyor" yapılır.
3. `steps/log-sets.yaml`: setler girilir.
4. `sql/lesson-over.sql`: ders "bitti" yapılır.
5. `steps/no-show.yaml`: gelmeme kuralı denenir.

## `auto.sh`

Antrenmanı sunucudaki bir iş ekler (açılıştan 1 dakika sonra, sonra 10 dakikada bir). Beklememek için `steps/auto-setup.yaml` ayarı açar, test sunucusu yeniden başlatılır, `steps/auto-check.yaml` sonucu kontrol eder. Telefonda: Geçti.

## Öğrenci senaryoları (`student.sh`)

Hesaplar, bağlantı, program, paket ve ders ekrandan değil `seed.py` ile sunucudan birkaç saniyede kurulur; telefonda yalnızca denenen adımlar kalır. Üçü birlikte 2026-12-23'te yaklaşık 16 dakika sürdü (kilit açılmasını bekleme dahil).

| Betik | Konu | Telefonda |
|---|---|---|
| `student-request.sh` | Öğrenci ders ister, hoca onaylar | Geçti |
| `student-sets.sh` | Öğrenci set girer; "set girebilsin: Hayır" yapılınca giremez | Geçti |
| `late-cancel.sh` | İptal süresi geçince iptal, hak yanar | Geçti |

`seed.py` sunucu isteklerini ve `PRIVACY_VERSION` değerini kendi içinde tutar; bunlar değişirse güncellenmeli.

## Ek senaryolar (2026-12-23, veri `seed.py` ile)

| Betik | Konu | Telefonda |
|---|---|---|
| `packages.sh` | Hak düşme ve geri ekleme, ödeme, paketi kapatma | Geçti |
| `end.sh` | Çalışmayı bitirme | Geçti |
| `invite-link.sh` | Oturumsuz davet linki, giriş, kabul | Geçti |
| `series.sh` | Dört haftalık ders, tek onayla kabul | Geçti (`pt-server` a06b585) |
| `reject.sh` | Ders isteğini reddetme | Geçti |
| `unanswered.sh` | Süresi geçen isteği "Ders yapıldı" yapma | Geçti |
| `errors.sh` | Yanlış davet kodu, sunucuya ulaşılamama | Geçti |

`all.sh` artık bütün senaryoları tek sunucu açılışında çalıştırır; biri kalınca diğerleri sürer. Ekran kilitlenirse tur durur.

## Son durum (2026-12-23, Galaxy A10, Android 11, Expo Go)

Yukarıdaki senaryoların hepsi en az bir kez geçti. Açık noktalar:

- `measurement.yaml` geçtikten sonra küçük bir düzenleme gördü, tekrar çalıştırılmadı.
- `all.sh` ile eski senaryoların tamamı 2026-12-23 düzeltmelerinden sonra henüz tekrar çalıştırılmadı.
- `program.yaml` artık aramada `incline` yazıyor; bu haliyle çalıştırılmadı.
- `run.sh`'a sonradan eklenenler (Expo Go'yu kapatma, `seed:` adımı) sonrasında eski ana testler tekrar çalıştırılmadı.
- `group.yaml` hocanın ders detayında "Katılacak" / "Katılmıyor" durumlarını kontrol etmiyor, yalnızca adlara bakıyor.

## Bulgular (kullanıcı gözünden)

Açık:

1. Sağlık verisi rızası kayıtta sorulmuyor. Öğrenci PAR-Q'yu doldurup gönderirken, hoca ölçümü kaydederken öğreniyor (koddan; telefonda denenmedi).
2. Ders sürerken set girilmiş olsa da gelişim ekranı "setleri girilmiş bir ders yok" diyor; yalnızca tamamlanan dersler sayılıyor.
3. Onay metninin ortasına dokunmak kutuyu işaretlemek yerine gizlilik metnini açıyor.
4. Gizlilik ekranında başlık × düğmesine yapışık.
5. "Programdan otomatik eklendi" notu `CLAUDE.md`'ye göre ders detayında, kodda antrenman ekranında.

Düzeltildi: içeriğin Android durum çubuğunun altına girmesi; egzersiz aramasında `incline` yazınca sonuç çıkmaması (düzeltme telefonda ayrıca denenmedi).

## Senaryo dışı kontroller (betikle tekrarlanmaz)

- `npx tsc --noEmit` ve `npx expo lint`: 2026-12-23'te hatasız (lint, Node 22.13 öncesi için uyarı veriyor).
- Gözle bakılanlar, senaryolar bunları yakalamaz: durum çubuğu boşluğu (Profil), gizlilik ekranındaki başlık, gelişim ekranının boş mesajı, onay metnine dokunma.

## Düzeltme yaparken senaryoları etkileyenler

- Onay kutusuna dokunma davranışı değişirse `parts/sign-up.yaml` (metnin ikinci satırına noktayla dokunuyor).
- Sağlık rızası form içinde istenirse `parts/health-consent.yaml`, `measurement.yaml`, `change.yaml`.
- Ekran metni değişirse o metni arayan senaryo kalır; bu uygulama hatası değildir.

## Senaryo yazarken

- `hideKeyboard` kullanma (Android'de Geri tuşu); `pressKey: Enter` kullan.
- Alan etiketi alanı odaklamaz: etiketin altındakine dokun.
- Türkçe karakter yazılamaz ("Test Ogrenci").
- Ekranın en altına dokunmak sistem gezinme çubuğuna denk gelir: önce kaydır.
- Anahtarlar (`Switch`) `rightOf` ile bulunamaz (Geri tuşuna ya da zile basar): `accessibilityLabel` ver, adıyla dokun.
- `run.sh` her testten önce Expo Go'yu kapatır; `sql/` adımları yalnızca dersi olan en yeni test hocasının derslerini değiştirir (testler veritabanını paylaşır; telefonda açık kalan eski oturum sunucuda yeniden hesap olur). Her test adımından önce ekran uyandırılır.
- `shots.yaml` mağaza görsellerini üretir (`seed:shots` ister), `all.sh` onu çalıştırmaz.
- Expo Go'nun yüzen "Tools" düğmesi `rightOf` seçicisine takılabilir: `below` ile daralt.
- Kaydet sonrası ekran geçişi sürerken dokunuş kaybolur: `waitForAnimationToEnd`.
- Kalan testte ekran görüntüsü ve kayıt `~/.maestro/tests/` altında.

## 2026-12-23 akşam bulguları (açık)

- Takvimdeki "Yanıtsız kalanlar > Ders yapıldı" onay sormadan paketten hak düşüyor; ders detayında aynı işlem onay soruyor.
- Davet ekranında hocanın adı yok.
- Bekleyen davet hesaba bağlı değil: linki açıp giriş yapılmazsa telefonda sonraki giren hesaba davet ekranı açılır.

## Salon senaryoları (2026-12-29, telefonda geçti)

| Betik | Konu |
|---|---|
| `gym-setup.sh` | Yönetici şube açar, hoca ve üye davet eder, ikisi kodla katılır |
| `gym-class.sh` | Hoca grup dersi açar, üye katılır, ayrılır, yeniden katılır |
| `gym-full.sh` | Dolu derse katılınamaz; hoca bir üyeyi çıkarınca katılınır; "Gelmedi" yoklamasını öğrenci görür |
| `gym-package.sh` | Paket girişi salona alınır; yönetici paket ve ödeme girer; hoca ücreti görmez; ders bitince hak düşer |

Veri `seed:gym` / `seed:gymclass` / `seed:gymfull` / `seed:gympack` ile kurulur. Biten dersi sayan sunucu işi 10 dakikada bir çalıştığı için `gym-package.sh` SQL adımından sonra sunucuyu yeniden başlatır. Kurum ve ilk şube `pt-server/scripts/create-gym.sql` ile test veritabanında açılır. `seed.py`'nin bütün türleri 2026-12-29'da sunucuya karşı denendi.

## Sıradaki iş: `feature/grup-dersi` testleri (2026-12-29)

Dal `main`'e alınmadan önce, bu sırayla:

1. `all.sh` ile eski senaryolar: 2026-12-29'da çalıştırıldı; kalanlar senaryo ve test düzeni kaynaklıydı, düzeltilip yeniden çalıştırılınca geçti.
2. Yeni salon senaryoları: dördü de yazıldı ve telefonda geçti (yukarıda).
3. Raporlar, hoca notu, salon bilgileri ve bildirimler ekranına şimdilik elle bakılır; tasarımları değişebilir.

`group.yaml` salonun grup dersini değil, hocanın birden fazla öğrencisini seçtiği "ortak ders"i dener.
Kuralların sunucu testleri var (`pt-server`, `feature/salon-grup-dersi` dalı, `Gym*ApiTest.kt`); telefonda yalnızca akış denenir.

## Henüz test edilmeyenler (bildirimler hariç)

Ders ve takvim:
- Grup dersine sonradan öğrenci ekleme ve çıkarma
- Saat değişikliğini öğrencinin istemesi ve reddedilmesi
- "Ders yapıldı" / yoklamanın grup dersinde kullanımı
- Dolu saatleri paylaşma; kapalı gün ve saatin öğrencide seçilememesi

Antrenman ve program:
- "Set girebilsin: Haber ver" (Evet ve Hayır denendi)
- Derse özel egzersiz ekleme, çıkarma, sıra değiştirme; programsız antrenman
- Kaydedilmemiş set taslağı uyarısı
- Program düzenleyip gelecek dersleri güncelleme
- "Programı öğrenci görebilsin" izni
- Egzersiz etiketleri; kendi egzersizini ekleme; süreli egzersiz; program silme

Paket, ölçüm, sağlık:
- Paket geçmişi; "Hakka işlenmemiş dersler"
- Çevre ve deri kıvrımı ölçümleri, ölçüm grafikleri
- PAR-Q formunun değişikliklerle yeniden doldurulması

Hesap ve bağlantı:
- Firebase girişi: şifre, "Şifremi unuttum", e-posta doğrulama (testler `dev` girişini kullanıyor)
- Birden fazla hoca; hocanın başka hocaya öğrenci olması
- Dönem özeti
- Profil bilgilerini düzenleme, bildirim ve e-postayla istek ayarları
- "Güncelleme gerekli" ekranı
- Hatalı değer girişi (geçersiz ölçüm, paket sayısı)
- Ölçüm silme

Platform: iOS, açık tema, büyük yazı boyutu, gerçek (EAS) derlemesi (testler Expo Go ile).

## Diğer dosyalar

- `parts/`: testlerin ortak adımları (giriş, çıkış, eşleştirme).
- `seed.py`: test verisini sunucudan kurar (`run.sh` içinde `seed:pair`, `seed:lesson`).
- `run.sh`: sunucuyu açıp verilen dosyaları sırayla çalıştırır.

## Güncel tutma

Arayüz metni ya da ekran akışı değişirse ilgili senaryoyu da güncelle.
