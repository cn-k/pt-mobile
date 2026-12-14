# pt-mobile

Personal trainer uygulamasının mobil tarafı: React Native, Expo SDK 58, Expo Router, TanStack Query, Firebase Auth (JS SDK). Expo Go ile çalışır, ek native modül gerekmez.

Backend: [pt-server](https://github.com/cn-k/pt-server)

## Bu sürümde olanlar

- Giriş ve kayıt (Firebase veya geliştirme modu)
- **Takvim:** haftalık görünüm, onay bekleyen istekler (seri istekleri tek kart), ders detayı
- **Ders iste:** kişi, gün, 30 dakikalık saat dilimi, süre, yer, haftalık tekrar (4/8/12 hafta veya süresiz)
- **Ders detayı:** kabul/ret, "bu dersi" veya "bu ve sonrakileri" iptal
- **Bağlantılar:** davet kodu oluşturma ve paylaşma, kod girme, e-posta ile istek, onay, bağlantıyı bitirme
- **Profil:** isim değiştirme, çıkış

Henüz olmayanlar: program ve set girişi, paketler, bildirimler, offline.

## Gereksinimler

- Node.js (LTS)
- Telefonda **Expo Go** uygulaması (App Store / Google Play)
- Çalışan bir [pt-server](https://github.com/cn-k/pt-server)

## Kurulum

```bash
npm install
```

`.env.example` dosyasını `.env` adıyla kopyalayıp `EXPO_PUBLIC_API_URL`'yi ayarlayın.

## Çalıştırma

```bash
npx expo start
```

Terminalde çıkan QR kodu telefonda okutun (iPhone'da Kamera, Android'de Expo Go içinden).

### Backend adresi

Telefon `localhost`'a ulaşamaz; adres uygulamayı nerede açtığınıza göre değişir:

| Nerede | `EXPO_PUBLIC_API_URL` |
| --- | --- |
| Telefonda Expo Go | `http://<bilgisayarın yerel IP'si>:7070` (telefon ve bilgisayar aynı Wi-Fi'da) |
| iOS Simulator (Mac) | `http://localhost:7070` |
| Android Emulator | `http://10.0.2.2:7070` |

Bilgisayarın IP'si: macOS'ta `ipconfig getifaddr en0`, Windows'ta `ipconfig` (IPv4 Address).

`.env` değiştikten sonra önbelleği temizleyerek başlatın:

```bash
npx expo start -c
```

### Firebase olmadan denemek

`.env` içinde `EXPO_PUBLIC_AUTH_MODE=dev` ve backend'de `AUTH_MODE=dev` iken sadece e-postayla giriş yapılır. İki farklı e-postayla (biri hoca, biri öğrenci) giriş yapıp akışı deneyebilirsiniz: profil sekmesinden çıkış yapıp diğer e-postayla girin.

### Firebase ile

1. Firebase konsolunda Authentication → Sign-in method → **E-posta/Şifre**'yi açın.
2. Proje ayarları → Genel → bir **Web uygulaması** ekleyin ve yapılandırma değerlerini `.env`'deki `EXPO_PUBLIC_FIREBASE_*` alanlarına yazın.
3. `EXPO_PUBLIC_AUTH_MODE=firebase` yapın; backend'de de `AUTH_MODE=firebase` ve `FIREBASE_CREDENTIALS` ayarlı olmalı.

## Kontroller

```bash
npx tsc --noEmit
npx expo lint
```

## Yapı

```
src/app/            ekranlar (Expo Router: her dosya bir ekran)
  (tabs)/           Takvim, Bağlantılar, Profil
  session/new.tsx   ders isteği formu
  session/[id].tsx  ders detayı
  invite/[code].tsx davet linki (ptapp://invite/KOD)
  sign-in.tsx
src/lib/            API istemcisi ve sorgular, kimlik, tarih yardımcıları
src/components/     ortak arayüz bileşenleri
```
