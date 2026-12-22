# pt-mobile

Fitle, personal trainer (PT) uygulaması; bu depo mobil istemcisi (Expo / React Native). Backend ayrı depoda: `pt-server`
(genelde bu klasörün yanında). Ürün kararları, iş kuralları ve proje durumu `pt-server/CLAUDE.md`'de; ikisini birlikte okuyun.

Kullanıcı Türkçe yazıyor: cevaplar, arayüz metinleri ve commit mesajları Türkçe.

@AGENTS.md

## Yığın

Expo SDK 58, React Native 0.88, React 19, TypeScript, Expo Router (NativeTabs, `Stack.Protected`, typed routes),
TanStack Query 5, Firebase JS SDK 13 (auth `@firebase/auth`'tan, AsyncStorage kalıcılığıyla). Expo Go ile çalışır:
yerel kod içeren paket eklemek development build gerektirir, eklemeden önce kullanıcıya sorun.

## Yapı

- `src/app/(tabs)`: Takvim (`index`, gün şeridi + seçili günün dersleri), Programlar, Öğrenciler (`people`, sadece hocaya: dönem seçmeli özet kartı, Aktif/Pasif öğrenci listesi), Özetim (`me`, öğrencinin kendi sekmesi; hocada sadece kendisi de bir hocanın öğrencisiyse görünür: tek hoca varsa doğrudan özet, birden fazlaysa hoca kartının köşesinde ok çıkar, dokununca aktif ve eski hocaların listesi açılır (`components/trainer-picker.tsx`), hiç yoksa davet kodu girişi), Profil (herkes için "Hocam" bölümünde davet kodu girişi: hoca hesabı da başka bir hocaya öğrenci olarak bağlanabilir).
  Arayüzde "bağlantı" kelimesi kullanılmaz: hoca için öğrenci/pasif öğrenci, öğrenci için hocan; "bağlantı" sadece koddaki teknik terim.
- `src/app/session/[id]` ders detayı (saat değiştirme: `components/reschedule-section.tsx`, bekleyen değişiklik kartı `components/reschedule-request.tsx`, Takvim'de de görünür; gün/saat seçimi `components/slot-picker.tsx`; hocanın başka dersi olan saatler "dolu" yazıp donuk kalır: hoca her zaman, öğrenci hoca paylaştıysa), Takvim'de hocaya "Yanıtsız kalanlar" (saati geçmiş, yanıtlanmamış istekler: Ders yapıldı / Kaldır, 30 gün), `session/new` ders isteği (modal; hoca birden fazla öğrenci seçerse grup dersi: her öğrenci ayrı onaylar, tekrarsız, hoca sonradan öğrenci ekleyip çıkarabilir; ders detayında `components/participants.tsx`, antrenman her öğrenciye ayrı, `studentId` ile seçilir), `session/workout/[id]` set girişi (setler alttaki tek Kaydet ile gider `components/save-bar.tsx`; kaydedilmeyenler telefonda taslak kalır `lib/set-drafts.ts`, çıkışta uyarılır; hoca burada derse özel egzersiz ekler, çıkarır, hedefleri ve sırayı değiştirir; programsız antrenman antrenman seçicide "Programsız başla"; öğrenciye program atanmışsa ders detayında antrenmanı olmayan derste hocaya sıradaki gün önerilir ("Pull Day ekle", altında "Başka antrenman seç"; sıra sunucuda hesaplanır, `WorkoutEnvelope.suggestion`); set girişi ders başlamadan 15 dk öncesine kadar kapalıdır ("Setler ders başlayınca girilebilir")),
  `program/[id]` program düzenleyici (`new` = yeni; mevcut programı kaydedince, bu programdan eklenmiş gelecek dersler varsa "güncel haline getirilsin mi" diye sorar, otomatik değil; günler `id` ile gönderilir), `relationship/[id]/` öğrenci sayfası: `index` (`components/relationship-overview.tsx`; konusu her zaman öğrenci. Hoca görünümü: öğrencinin kartı, Ders iste / Ölçüm ekle, özet kutuları: kalan hak, bu ay ders, kilo; program kartı (atama; ada dokununca içerik); Antrenman gelişimi, Ölçümler, Dersler, Paketler ekranlarına giden liste; çalışmayı bitir. Öğrenci görünümü, Özetim ile aynı: en üstte hoca kartı (Ders iste / Ara / E-posta; birden fazla hocada köşede ok), altında kendi özeti ve listesi), `progress` (antrenman gelişimi: dönem seçimi yok, tek haftalık sütun grafiği yana kaydırılır (12 hafta görünür, en yeni haftada açılır; sunucudan `weeks=all`, en fazla 104 hafta); başlıktaki toplam ve değişim görünen aralığa göre; seçili haftanın başlığı hafta aralığıdır; en üstte kompakt ayarlar: Toplam yük / En ağır set açık, diğer ölçüler "Daha fazla ölçü" altında; hareketler tek satır özetle, "Değiştir" ile açılır; altında grafik (ölçünün tek cümlelik açıklaması grafiğin notunda); seçili haftada rekor yazılır (rekor = önceki en iyiyi aşan antrenman, `lib/progress.ts` `records`); seçim telefonda hatırlanır; etiketler bu ekranda şimdilik yok; ölçüler `lib/progress.ts` `METRICS`), `measurements` (üstte Genel / Çevre / Deri kıvrımı seçimi formu ve geçmişi süzer; Genel'de kas oranı da var; Çevre ve Deri kıvrımı geçmişi açılır kartlardır (önceki ölçüme göre fark); deri kıvrımında yağ oranı kaydetmeden gösterilir, formül `lib/bodyfat.ts` sunucuyla aynı olmalı; ölçümü sadece hoca ekler; `add=1` formu açar; üstte kart özeti `components/measurement-overview.tsx`: kilo, yağ oranı (kaynak etiketi: Cihaz / Deri kıvrımı), bel, kas, yağsız kütle herkese; BMI, bel/boy, bel/kalça, çevreyle yağ tahmini ve renkli aralıklar hocaya hep, öğrenciye hoca "Ölçüm değerlendirmesini öğrenci görebilsin" derse; her kart o ölçünün en son değeridir, en yeni kayıttan değilse tarihi yazılır (42 günden eskiler soluk); kilo+yağ (yağsız kütle), bel+kalça ve çevre tahmini gibi iki değişkeni birleştiren hesaplar yalnızca 14 gün içinde ölçülmüşse çıkar, boy hariç; geçmiş satırlarında BMI, bel/kalça, bel/boy ve yağ oranı için renkli aralık noktası (hocaya hep, öğrenciye izinle); altında `components/measurement-charts.tsx`: tek ekranda ölçü seçmeli sütun grafiği (sütuna dokununca değer; yağ oranında yöntem rengi; "Yağ / yağsız kütle" bir çip; izin varsa BMI, bel/boy, bel/kalça çipleri ve sütunlar aralık rengiyle boyanır); kart göstergelerinde bölge sınırı sayıları ve ⓘ açıklaması; hesaplar `lib/body-metrics.ts`, kayıtlı yağ oranı çevre tahminine hep önceliklidir; boy bir kez girilir, çevre formu boy ister sadece hiç boy yokken), `programs` (eski programlar, tarihleriyle; yalnızca varsa listede görünür, güncel program kartta), `sessions` (gelme oranı ve geçmiş dersler), `packages` (kalan hak ve paket kartları; hocaya "Hakka işlenmemiş dersler": paketsiz yapılmış son 30 gündeki dersler için Haktan düş / Kapat), `package/[packageId]` (paket işlemleri ve geçmişi), `parq` (PAR-Q+ sağlık formu, sorular `lib/parq.ts`; öğrenci doldurur, hoca sonucu görür; önceki forma göre değişenler ve tüm formlar listelenir; hoca "Gördüm" diyene kadar öğrenci sayfasında ve ders detayında `ParqAlert`), `permissions` (İzinler, listenin son satırı, sadece hocaya: set girebilsin mi `components/set-permission.tsx` Evet / Haber ver / Hayır, altında "Programı öğrenci görebilsin" ve "Ölçüm değerlendirmesini öğrenci görebilsin" (varsayılan kapalı), "Dolu saatlerimi öğrenci görebilsin" (varsayılan kapalı; açıksa öğrenci ders isterken hocanın dolu saatlerini donuk görür); "Sıradaki antrenmanı otomatik ekle" (varsayılan kapalı; açıksa program atanmış öğrencinin derslerine dersten ~24 saat önce sıradaki gün eklenir, ders detayında "Programdan otomatik eklendi" notu çıkar); "Haber ver"de hoca antrenman ekranında "Gördüm" der; yeni öğrenci bazlı izinler buraya), `program` (atanmış programın salt okunur görünümü; öğrenci sadece hoca "Programı öğrenci görebilsin" anahtarını açtıysa açabilir, kapalıyken Özetim'de sadece program ve gün adları görünür). Ortak parçalar `components/relationship-parts.tsx`; davet kodu girişi ve bekleyen istekler `components/connect-parts.tsx`. Her bilginin tek yeri var: ders detayında paket sadece hocaya "pakette hak yok" uyarısı olarak görünür. `privacy` gizlilik metni (taslak, `lib/privacy.ts`; `PRIVACY_VERSION` değişince herkesten yeniden onay istenir: kayıtta onay kutusu, eski hesaplarda sekmelerden önce `components/privacy-gate.tsx`), `feedback` geri bildirim formu (modal). Davet linkiyle gelen oturumsuz kişi: `invite/[code]` oturumsuz da açılır, kod `lib/pending-invite.ts` ile saklanır, girişten sonra davet ekranı yeniden açılır; kayıtta "Hoca mısın?" sorulmaz. `availability` hocanın müsait saatleri (Profil'den; hafta ve gün seçip yarım saatlik kutular açılıp kapanır, "Sadece bu hafta" ya da "Her zaman" kaydedilir; öğrencinin ders isteği ekranında kapalı gün ve saatler seçilemez), Profil'in en altında "Hesabımı sil". `invite-student` hocanın davet ekranı (kod ve e-postayla davet, modal; e-posta doğrulanmamışsa ya da ad soyad eksikse önce kontrol listesi), `invite/[code]`, `sign-in`.
  Bağlantı tek yönlü: sadece hoca öğrenci ekler; öğrenci davet kodunu girer.
  Yeni yığın ekranını `src/app/_layout.tsx`'teki `Stack.Protected` içine kaydedin.
- `components/exercise-picker.tsx`: egzersiz seçimi; etikete göre süzme, etiketleme, kendi etiketini ekleme/silme (`components/tag-chips.tsx`). Etiket düzenleme yalnızca bu ekranda; hocanın kendi etiketlerini öğrenci görmez.
- `src/lib/api.ts`: backend tipleri, `api()` fetch sarmalayıcı, tüm TanStack Query hook'ları. Backend yanıt şekli değişirse tipler burada güncellenir.
  Mutasyonlar ilgili sorgu anahtarlarını geçersiz kılar; antrenman ve paket işlemleri sunucunun döndürdüğü güncel veriyi önbelleğe yazar.
- `src/lib/profile.ts`: cinsiyet etiketleri, doğum tarihi biçimleri (GG.AA.YYYY ↔ YYYY-MM-DD), yaş.
- `src/lib/auth.tsx`: `dev` modu (şifresiz, e-posta = kimlik; sadece geliştirme) ve `firebase` modu (e-posta/şifre, girişte "Şifremi unuttum", kayıtta doğrulama e-postası; doğrulanmamışsa `components/verify-email-banner.tsx` uyarısı). Beta ve canlı Firebase ile çalışır.
- `src/components/ui.tsx`: ortak bileşenler (`Screen`, `Card`, `Txt`, `Button`, `Field`, `Chip`, `Avatar`, `ActionButton`, `StatTile`, `ListGroup`/`ListRow` ...). Renkler `useColors()` (`accent` simge renkleri, `primaryTint`). `Button` `secondary` açık mavi zeminli. Simgeler `components/icon.tsx` (`expo-symbols`: iOS SF Symbols, Android Material); yeni simgeyi oradaki listeye ekleyin.
  `Screen`: sekme ekranlarında varsayılan; yığın ekranlarında `withTopInset={false}` verin (iOS'ta başlık ve klavye boşluğunu sistem ayarlar,
  ayrıca `KeyboardAvoidingView` eklemeyin).

## Sürüm ve güncelleme kuralları

- `runtimeVersion` politikası `fingerprint`: `eas update` yalnızca yerel kodu aynı olan derlemelere gider. Yerel kod değişince (paket, izin, simge, şema) yeni derleme alınır; eski derlemeler o güncellemeyi almaz.
- Uygulama her istekte `X-App-Version` (app.json `version`) gönderir. Sunucudaki `MIN_APP_VERSION` ortam değişkeni bundan eski sürümlere 426 `upgrade_required` döndürür ve uygulama "Güncelleme gerekli" ekranına geçer (`lib/upgrade.ts`, `components/upgrade-required.tsx`). Başlık göndermeyen eski derlemeler engellenmez. Mağazada eski sürümleri kapatmak için sunucuda bu değişkeni yükseltin.
- Uygulama şeması `fitle://` (eski `ptapp://` de kayıtlı). Değiştirmek yeni derleme ister.

## Komutlar

```bash
npx expo start -c        # .env değişince -c ile
npm run start:prod       # aynısı, ama canlı (Railway) sunucuya bağlanır
npx eas-cli@latest build -p android --profile preview   # A10 için APK (canlı sunucu)
npx eas-cli@latest update --channel preview --environment preview --message "..."   # kurulu uygulamaya kod güncellemesi
npx tsc --noEmit
npx expo lint
```

`.env`: `EXPO_PUBLIC_API_URL` boşsa geliştirmede backend adresi Expo sunucusunun adresinden türetilir (`http://<IP>:7070`, `src/lib/config.ts`), ağ değişince elle güncellenmez. `EXPO_PUBLIC_AUTH_MODE` backend'deki `AUTH_MODE` ile aynı olmalı.
`EXPO_PUBLIC_*` değerleri uygulamaya gömülür, gizli bilgi koymayın.

## Durum (2026-12-18)

Android telefonda (Galaxy A10) canlı sunucuya bağlı Fitle APK'sı, iPhone'da Expo Go ile deneniyor (`npm run start:prod` canlıya, `npx expo start -c` Mac'teki backend'e bağlanır). Telefonda bildirilen ilk sorun (içeriğin iOS başlık çubuğu altında kalması) düzeltildi
ve telefonda doğrulandı. Hoca ekranları (Programlar sekmesi, iptal ve gelmeme kuralı) `useIsTrainer()` ile görünür: hoca özelliği açık olana (`me.isTrainer`,
kayıtta "Hoca mısın?" sorusu, Profil'de anahtar) veya en az bir bağlantısında hoca olana.
Push bildirimleri: `lib/push.ts` oturum açılınca izin ister, Expo bildirim adresini `PUT /api/me/push-token` ile kaydeder, çıkışta siler; bildirime dokununca ders açılır. Expo Go'da paket hiç yüklenmez (Android Expo Go uzaktan bildirimi desteklemez), sadece EAS build'de çalışır. EAS projesi ve EAS Update kurulu (`eas.json`; uygulama ayarları EAS'te `preview`/`production` ortam değişkenleri, `.env` oraya gitmez). Android için `google-services.json` kökte, FCM V1 anahtarı EAS'te yüklü; APK A10'da kurulu, bildirim uçtan uca çalışıyor. JS değişiklikleri `eas update` ile gider (telefonda uygulamayı iki kez açmak gerekir).
Listeler kendiliğinden yenilenir (`lib/refresh.ts`: uygulamaya dönünce, bildirim gelince, sekme açılınca; ilişki ve ders listeleri 30 sn'de bir).
Sunucu ve veritabanı yedeği hakkında: pt-server/CLAUDE.md "Canlı ortam". Paket kimliği `com.cakdeniz.fitle` (Android ve iOS; mağazaya yüklendikten sonra değiştirilemez). Hocanın bildirim ayarları Profil > Bildirimler.
E-postayla istek almak Profil'de varsayılan kapalı bir ayar; istek yanıtı her durumda aynı mesajdır (bkz. pt-server/CLAUDE.md).
Onaylanan, henüz yazılmayan: kurum ve yönetici rolü (ayrı web paneli).
Park edilen iş: `park/native-tab-headers` dalı (sekmelerde yerel büyük başlık ve + butonu), Android'de denenecek.

Sıradaki işler:
- Gerçek logo (şimdilik geçici beyaz "F" simgesi, `assets/images`; simge yeni derleme ister, `eas update` ile gitmez).
- Davet linki: sunucuda `/invite/KOD` sayfası hazır; canlıda `INVITE_LINK_BASE=https://<sunucu adresi>/invite` ayarlanmalı, mağaza adresleri (`PLAY_STORE_URL`, `APP_STORE_URL`) yayından sonra eklenir.
- Sentry kodda bağlı (`lib/sentry.ts`, org `azultrader`, proje `fitle`; geliştirmede kapalı, kişisel veri gönderilmez). Yerel kod içerir: yeni Android derlemesi gerekir. Kaynak haritası yüklemesi (config plugin + `SENTRY_AUTH_TOKEN`) mağaza derlemesinde eklenecek.
- Mağaza hazırlığı: herkese açık gizlilik ve hesap silme sayfaları, KVKK metni (hukukçu), Apple inceleme demo hesabı,
  Google kapalı test şartı, Apple Developer üyeliği (iPhone derlemesi için).
