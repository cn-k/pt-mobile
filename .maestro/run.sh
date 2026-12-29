#!/usr/bin/env bash
# Smoke test on a USB-connected Android phone with Expo Go, against a dev-auth backend.
# Starts its own backend (7071), Metro (8082) and a throwaway Postgres (Docker), leaving
# the usual 7070/8081 and the development database alone.
set -euo pipefail
export MAESTRO_CLI_NO_ANALYTICS=1 MAESTRO_CLI_ANALYSIS_NOTIFICATION_DISABLED=true
APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"
export SERVER_DIR="${SERVER_DIR:-$APP_DIR/../../java/pt-server}"
IP="$(ipconfig getifaddr en0)"
LOG_DIR="$(mktemp -d)"

adb get-state >/dev/null 2>&1 || { echo "Telefon bulunamadı: USB hata ayıklamayı açıp kabloyla bağlayın."; exit 1; }

for port in 7071 8082; do
  if lsof -nP -tiTCP:$port -sTCP:LISTEN >/dev/null; then echo "Port $port dolu."; exit 1; fi
done

DB=fitle-smoke-db
PIDS=()
cleanup() {
  set +e
  [[ "${OLD_TIMEOUT:-}" =~ ^[0-9]+$ ]] && adb shell settings put system screen_off_timeout "$OLD_TIMEOUT"
  for pid in ${PIDS[@]+"${PIDS[@]}"}; do pkill -P "$pid" 2>/dev/null; kill "$pid" 2>/dev/null; done
  # Expo Go would otherwise stay on the test bundle and report the server as unreachable.
  adb shell am force-stop host.exp.exponent >/dev/null 2>&1
  # Ports were free at start, so their listeners are ours (Gradle and npx leave children behind).
  for port in 7071 8082; do kill $(lsof -nP -tiTCP:$port -sTCP:LISTEN) 2>/dev/null; done
  docker rm -f "$DB" >/dev/null 2>&1
}
trap cleanup EXIT

docker rm -f "$DB" >/dev/null 2>&1 || true
# tmpfs: the throwaway database lives in memory, so a full Docker disk does not matter.
docker run -d --rm --name "$DB" --tmpfs /var/lib/postgresql/data -e POSTGRES_PASSWORD=smoke -p 127.0.0.1:5439:5432 postgres:17-alpine >/dev/null
for _ in $(seq 60); do docker exec "$DB" pg_isready -h 127.0.0.1 -q && break; sleep 1; done
start_server() {
  (cd "$SERVER_DIR" && AUTH_MODE=dev APP_ENV=development PORT=7071 JAVA_HOME="${SERVER_JAVA_HOME:-$HOME/.sdkman/candidates/java/21.0.5-tem}" \
    DATABASE_URL="postgresql://postgres:smoke@127.0.0.1:5439/postgres" exec ./gradlew run >>"$LOG_DIR/server.log" 2>&1) &
  PIDS+=($!)
}
start_server
(cd "$APP_DIR" && CI=1 EXPO_PUBLIC_AUTH_MODE=dev EXPO_PUBLIC_API_URL="http://$IP:7071" exec npx expo start -c --port 8082 >"$LOG_DIR/metro.log" 2>&1) &
PIDS+=($!)

echo "Sunucular açılıyor (loglar: $LOG_DIR)"
for url in "http://$IP:7071" "http://$IP:8082/status"; do
  for _ in $(seq 90); do curl -s -o /dev/null "$url" && break; sleep 2; done
  curl -s -o /dev/null "$url" || { echo "Açılmadı: $url"; exit 1; }
done

# Build the bundle before the phone asks for it; the first build takes minutes on a cold cache.
echo "Uygulama paketi hazırlanıyor..."
BUNDLE="$(curl -sf -m 60 -H 'expo-platform: android' -H 'accept: application/expo+json,application/json' "http://$IP:8082/" |
  python3 -I -c 'import json,sys; print(json.load(sys.stdin)["launchAsset"]["url"])')"
curl -sf -m 600 -o /dev/null "$BUNDLE" || { echo "Paket hazırlanamadı (log: $LOG_DIR/metro.log)"; exit 1; }
adb shell am force-stop host.exp.exponent

OLD_TIMEOUT="$(adb shell settings get system screen_off_timeout | tr -d '\r')"
adb shell settings put system screen_off_timeout 600000

locked() { adb shell dumpsys window | grep 'isKeyguardShowing=true' >/dev/null; }
if locked; then echo "Telefonun kilidini açın, bekliyorum..."; fi
for _ in $(seq 150); do locked || break; sleep 2; done
if locked; then echo "Telefon kilitli kaldı."; exit 1; fi
# Arguments run in order: *.yaml is a Maestro flow, *.sql changes the throwaway database
# (e.g. moving a lesson in time), stop-server stops the test backend, restart-server restarts the test backend so that its jobs run
# again a minute later, and seed:pair / seed:lesson create data through the API (seed.py) and hand
# the account e-mails to the flows that follow. A later flow continues where the previous one left the app.
[ $# -gt 0 ] || set -- "$APP_DIR/.maestro/smoke.yaml"
# "test:NAME" starts a named test: when one of its steps fails, the rest of it is skipped and the
# next test still runs, on the same servers. A summary is printed at the end.
ENVS=()
run_step() {
  local step="$1"
  if [[ "$step" == seed:* ]]; then
    local out
    out="$(python3 -I "$APP_DIR/.maestro/seed.py" "http://$IP:7071" "${step#seed:}")" || return 1
    ENVS=()
    while read -r line; do ENVS+=(-e "$line"); done <<<"$out"
  elif [[ "$step" == menu-key ]]; then
    adb shell input keyevent 82
  elif [[ "$step" == stop-server ]]; then
    kill $(lsof -nP -tiTCP:7071 -sTCP:LISTEN) 2>/dev/null || true
  elif [[ "$step" == restart-server ]]; then
    kill $(lsof -nP -tiTCP:7071 -sTCP:LISTEN) 2>/dev/null || true
    for _ in $(seq 30); do lsof -nP -tiTCP:7071 -sTCP:LISTEN >/dev/null || break; sleep 1; done
    ensure_server
  elif [[ "$step" == *.sql ]]; then
    docker exec -i "$DB" psql -q -v ON_ERROR_STOP=1 -U postgres <"$step"
  else
    # A dozing screen leaves Maestro waiting on a black display.
    adb shell input keyevent KEYCODE_WAKEUP >/dev/null 2>&1 || true
    JAVA_HOME="${MAESTRO_JAVA_HOME:-$HOME/.sdkman/candidates/java/17.0.14-tem}" maestro test -e APP_URL="exp://$IP:8082" ${ENVS[@]+"${ENVS[@]}"} "$step"
  fi
}
ensure_server() {
  lsof -nP -tiTCP:7071 -sTCP:LISTEN >/dev/null && return 0
  start_server
  for _ in $(seq 90); do curl -s -o /dev/null "http://$IP:7071" && return 0; sleep 2; done
  return 1
}

SUMMARY=(); NAME=""; FAILED=0; ANY=0
finish_test() {
  [[ -n "$NAME" ]] || return 0
  if ((FAILED)); then SUMMARY+=("KALDI  $NAME"); else SUMMARY+=("GEÇTİ  $NAME"); fi
}
for step in "$@"; do
  if [[ "$step" == test:* ]]; then
    finish_test; NAME="${step#test:}"; FAILED=0
    echo "=== $NAME $(date +%T)"
    ensure_server || FAILED=1
    # The previous test may have left the app on a screen that openLink does not leave.
    adb shell am force-stop host.exp.exponent >/dev/null 2>&1 || true
  elif ((!FAILED)); then
    run_step "$step" || { FAILED=1; ANY=1; [[ -n "$NAME" ]] || break; }
  fi
done
finish_test
printf '%s\n' ${SUMMARY[@]+"${SUMMARY[@]}"}
exit $ANY
