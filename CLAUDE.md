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

- `src/app/(tabs)`: Takvim (`index`), Programlar, Bağlantılar (`people`), Profil.
- `src/app/session/[id]` ders detayı, `session/new` ders isteği (modal), `session/workout/[id]` set girişi,
  `program/[id]` program düzenleyici (`new` = yeni), `relationship/[id]` paketler ve haklar, `invite/[code]`, `sign-in`.
  Yeni yığın ekranını `src/app/_layout.tsx`'teki `Stack.Protected` içine kaydedin.
- `src/lib/api.ts`: backend tipleri, `api()` fetch sarmalayıcı, tüm TanStack Query hook'ları. Backend yanıt şekli değişirse tipler burada güncellenir.
  Mutasyonlar ilgili sorgu anahtarlarını geçersiz kılar; antrenman ve paket işlemleri sunucunun döndürdüğü güncel veriyi önbelleğe yazar.
- `src/lib/auth.tsx`: `dev` modu (şifresiz, e-posta = kimlik) ve `firebase` modu.
- `src/components/ui.tsx`: ortak bileşenler (`Screen`, `Card`, `Txt`, `Button`, `Field`, `Chip` ...). Renkler `useColors()`.
  `Screen`: sekme ekranlarında varsayılan; yığın ekranlarında `withTopInset={false}` verin (iOS'ta başlık ve klavye boşluğunu sistem ayarlar,
  ayrıca `KeyboardAvoidingView` eklemeyin).

## Komutlar

```bash
npx expo start -c        # .env değişince -c ile
npx tsc --noEmit
npx expo lint
```

`.env`: `EXPO_PUBLIC_API_URL` telefonda bilgisayarın yerel IP'si olmalı (localhost değil), `EXPO_PUBLIC_AUTH_MODE` backend'deki `AUTH_MODE` ile aynı olmalı.
`EXPO_PUBLIC_*` değerleri uygulamaya gömülür, gizli bilgi koymayın.

## Durum (2026-12-15)

Kullanıcı Expo Go ile telefonda dev modunda deniyor. Telefonda bildirilen ilk sorun (içeriğin iOS başlık çubuğu altında kalması) düzeltildi
ve telefonda doğrulandı. Hoca ekranları (Programlar sekmesi, iptal ve gelmeme kuralı) `useIsTrainer()` ile görünür: hoca özelliği açık olana (`me.isTrainer`,
kayıtta "Hoca mısın?" sorusu, Profil'de anahtar) veya en az bir bağlantısında hoca olana.
Bilinen eksik: davet linkiyle gelip oturumu açık olmayan kişi giriş ekranına düşer, davet kodu girişten sonra korunmaz.
E-postayla istek almak Profil'de varsayılan kapalı bir ayar; istek yanıtı her durumda aynı mesajdır (bkz. pt-server/CLAUDE.md).
Onaylanan, henüz yazılmayan: kurum ve yönetici rolü (ayrı web paneli).
Park edilen iş: `park/native-tab-headers` dalı (sekmelerde yerel büyük başlık ve + butonu), Android'de denenecek.
