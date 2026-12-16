# pt-mobile

Personal trainer (PT) uygulamasının mobil istemcisi (Expo / React Native). Backend ayrı depoda: `pt-server`
(genelde bu klasörün yanında). Ürün kararları, iş kuralları ve proje durumu `pt-server/CLAUDE.md`'de; ikisini birlikte okuyun.

Kullanıcı Türkçe yazıyor: cevaplar, arayüz metinleri ve commit mesajları Türkçe.

@AGENTS.md

## Yığın

Expo SDK 58, React Native 0.88, React 19, TypeScript, Expo Router (NativeTabs, `Stack.Protected`, typed routes),
TanStack Query 5, Firebase JS SDK 13 (auth `@firebase/auth`'tan, AsyncStorage kalıcılığıyla). Expo Go ile çalışır:
yerel kod içeren paket eklemek development build gerektirir, eklemeden önce kullanıcıya sorun.

## Yapı

- `src/app/(tabs)`: Takvim (`index`, gün şeridi + seçili günün dersleri), Programlar, Öğrenciler (`people`, sadece hocaya: dönem seçmeli özet kartı, Aktif/Pasif öğrenci listesi), Gelişimim (`me`, öğrencinin kendi sekmesi; hocada sadece kendisi de bir hocanın öğrencisiyse görünür: tek hoca varsa doğrudan özet, birden fazlaysa üstte hoca seçici, hiç yoksa davet kodu girişi), Profil.
  Arayüzde "bağlantı" kelimesi kullanılmaz: hoca için öğrenci/pasif öğrenci, öğrenci için hocan; "bağlantı" sadece koddaki teknik terim.
- `src/app/session/[id]` ders detayı, `session/new` ders isteği (modal), `session/workout/[id]` set girişi (hoca burada derse özel egzersiz ekler, çıkarır, hedefleri ve sırayı değiştirir; programsız antrenman antrenman seçicide "Programsız başla"),
  `program/[id]` program düzenleyici (`new` = yeni), `relationship/[id]/` öğrenci sayfası: `index` (`components/relationship-overview.tsx`; konusu her zaman öğrenci. Hoca görünümü: öğrencinin kartı, Ders iste / Ölçüm ekle, özet kutuları: kalan hak, bu ay ders, kilo; atanmış program; Gelişim, Ölçümler, Dersler, Paketler ekranlarına giden liste; çalışmayı bitir. Öğrenci görünümü, Gelişimim ile aynı: önce kendi özeti ve listesi, hoca altta küçük bir kartta), `progress` (antrenman gelişimi: hacim ve egzersiz bazında en iyi set), `measurements` (`add=1` formu açar), `sessions` (gelme oranı ve geçmiş dersler), `packages` (paketler ve hak geçmişi), `program` (atanmış programın salt okunur görünümü; öğrenci sadece hoca "Programı öğrenci görebilsin" anahtarını açtıysa açabilir, kapalıyken Gelişimim'de sadece program ve gün adları görünür). Ortak parçalar `components/relationship-parts.tsx`; davet kodu girişi ve bekleyen istekler `components/connect-parts.tsx`. Her bilginin tek yeri var: ders detayında paket sadece hocaya "pakette hak yok" uyarısı olarak görünür. `privacy` gizlilik metni (taslak, `lib/privacy.ts`; `PRIVACY_VERSION` değişince herkesten yeniden onay istenir: kayıtta onay kutusu, eski hesaplarda sekmelerden önce `components/privacy-gate.tsx`), `feedback` geri bildirim formu (modal). Davet linkiyle gelen oturumsuz kişi: `invite/[code]` oturumsuz da açılır, kod `lib/pending-invite.ts` ile saklanır, girişten sonra davet ekranı yeniden açılır; kayıtta "Hoca mısın?" sorulmaz. `availability` hocanın çalışma saatleri (Profil'den; öğrencinin ders isteği ekranında saat dışı günler ve saatler kapalı), Profil'in en altında "Hesabımı sil". `invite-student` hocanın davet ekranı (kod ve e-postayla davet, modal; e-posta doğrulanmamışsa ya da ad soyad eksikse önce kontrol listesi), `invite/[code]`, `sign-in`.
  Bağlantı tek yönlü: sadece hoca öğrenci ekler; öğrenci davet kodunu girer.
  Yeni yığın ekranını `src/app/_layout.tsx`'teki `Stack.Protected` içine kaydedin.
- `src/lib/api.ts`: backend tipleri, `api()` fetch sarmalayıcı, tüm TanStack Query hook'ları. Backend yanıt şekli değişirse tipler burada güncellenir.
  Mutasyonlar ilgili sorgu anahtarlarını geçersiz kılar; antrenman ve paket işlemleri sunucunun döndürdüğü güncel veriyi önbelleğe yazar.
- `src/lib/profile.ts`: cinsiyet etiketleri, doğum tarihi biçimleri (GG.AA.YYYY ↔ YYYY-MM-DD), yaş.
- `src/lib/auth.tsx`: `dev` modu (şifresiz, e-posta = kimlik; sadece geliştirme) ve `firebase` modu (e-posta/şifre, girişte "Şifremi unuttum", kayıtta doğrulama e-postası; doğrulanmamışsa `components/verify-email-banner.tsx` uyarısı). Beta ve canlı Firebase ile çalışır.
- `src/components/ui.tsx`: ortak bileşenler (`Screen`, `Card`, `Txt`, `Button`, `Field`, `Chip`, `Avatar`, `ActionButton`, `StatTile`, `ListGroup`/`ListRow` ...). Renkler `useColors()` (`accent` simge renkleri, `primaryTint`). `Button` `secondary` açık mavi zeminli. Simgeler `components/icon.tsx` (`expo-symbols`: iOS SF Symbols, Android Material); yeni simgeyi oradaki listeye ekleyin.
  `Screen`: sekme ekranlarında varsayılan; yığın ekranlarında `withTopInset={false}` verin (iOS'ta başlık ve klavye boşluğunu sistem ayarlar,
  ayrıca `KeyboardAvoidingView` eklemeyin).

## Komutlar

```bash
npx expo start -c        # .env değişince -c ile
npx tsc --noEmit
npx expo lint
```

`.env`: `EXPO_PUBLIC_API_URL` boşsa geliştirmede backend adresi Expo sunucusunun adresinden türetilir (`http://<IP>:7070`, `src/lib/config.ts`), ağ değişince elle güncellenmez. `EXPO_PUBLIC_AUTH_MODE` backend'deki `AUTH_MODE` ile aynı olmalı.
`EXPO_PUBLIC_*` değerleri uygulamaya gömülür, gizli bilgi koymayın.

## Durum (2026-12-15)

Kullanıcı Expo Go ile telefonda dev modunda deniyor. Telefonda bildirilen ilk sorun (içeriğin iOS başlık çubuğu altında kalması) düzeltildi
ve telefonda doğrulandı. Hoca ekranları (Programlar sekmesi, iptal ve gelmeme kuralı) `useIsTrainer()` ile görünür: hoca özelliği açık olana (`me.isTrainer`,
kayıtta "Hoca mısın?" sorusu, Profil'de anahtar) veya en az bir bağlantısında hoca olana.
Push bildirimleri: `lib/push.ts` oturum açılınca izin ister, Expo bildirim adresini `PUT /api/me/push-token` ile kaydeder, çıkışta siler; bildirime dokununca ders açılır. Expo Go'da paket hiç yüklenmez (Android Expo Go uzaktan bildirimi desteklemez), sadece EAS build'de çalışır. Eksik: `eas init` (app.json'a `extra.eas.projectId`), Android için Firebase FCM anahtarı (EAS'e yüklenir), paket kimliği `com.cakdeniz.pt` (Android ve iOS; mağazaya yüklendikten sonra değiştirilemez). Hocanın bildirim ayarları Profil > Bildirimler.
E-postayla istek almak Profil'de varsayılan kapalı bir ayar; istek yanıtı her durumda aynı mesajdır (bkz. pt-server/CLAUDE.md).
Onaylanan, henüz yazılmayan: kurum ve yönetici rolü (ayrı web paneli).
Park edilen iş: `park/native-tab-headers` dalı (sekmelerde yerel büyük başlık ve + butonu), Android'de denenecek.
