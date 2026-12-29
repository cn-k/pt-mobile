#!/bin/sh
# Mobil uygulamanın geliştirme ortamını değiştirir: .env.test ya da .env.prod dosyasını .env'e kopyalar.
#   ./switch.sh test   Mac'teki backend + test Firebase
#   ./switch.sh prod   Railway (canlı) backend + canlı Firebase
#   ./switch.sh        şu anki ortamı gösterir
# Telefonda kurulu uygulamayı ve EAS derlemelerini etkilemez.
set -eu
cd "$(dirname "$0")"

current() {
  for name in test prod; do
    if [ -f .env ] && [ -f ".env.$name" ] && cmp -s .env ".env.$name"; then
      echo "$name"
      return
    fi
  done
  echo "özel"
}

case "${1:-}" in
  "")
    echo "Şu anki ortam: $(current)"
    [ "$(current)" != "özel" ] || echo ".env, .env.test ve .env.prod dosyalarının ikisinden de farklı."
    exit 0
    ;;
  test | prod) ;;
  *)
    echo "Kullanım: ./switch.sh [test|prod]" >&2
    exit 1
    ;;
esac

if [ ! -f ".env.$1" ]; then
  echo ".env.$1 bulunamadı; .env.example dosyasından oluşturun." >&2
  exit 1
fi

# Elle değiştirilmiş .env kaybolmasın.
if [ -f .env ] && [ "$(current)" = "özel" ]; then
  cp .env .env.backup
  echo "Eski .env, .env.backup olarak saklandı."
fi

cp ".env.$1" .env
echo "Ortam: $1"
[ "$1" != "prod" ] || echo "DİKKAT: Canlı ortam. Yaptığın her şey gerçek verilere işler."
echo "Expo'yu yeniden başlat: npx expo start -c"
