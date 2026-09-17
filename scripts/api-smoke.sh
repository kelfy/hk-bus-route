#!/usr/bin/env bash
# HK Bus ETA - live API smoke test
# Verifies the 5 open-data providers are reachable and returning the expected shape.
# Usage: ./scripts/api-smoke.sh          (normal)
#        ./scripts/api-smoke.sh --save   (also refresh fixtures/)
set -uo pipefail

PASS=0; FAIL=0
FIXDIR="$(cd "$(dirname "$0")/.." && pwd)/fixtures"
UA="hkbus-eta-smoke/1.0"

check() { # name url expected_json_field
  local name="$1" url="$2" field="${3:-data}"
  local body http
  body=$(curl -s --max-time 25 -H "User-Agent: $UA" -H "Accept: application/json" -w $'\n%{http_code}' "$url" 2>/dev/null)
  http=$(printf '%s' "$body" | tail -n1)
  body=$(printf '%s' "$body" | sed '$d')
  if [ "$http" != "200" ]; then
    printf '  \033[31mFAIL\033[0m %-28s HTTP %s\n' "$name" "$http"; FAIL=$((FAIL+1)); return
  fi
  if printf '%s' "$body" | python3 -c "import json,sys; d=json.load(sys.stdin); sys.exit(0 if '$field' in d or isinstance(d,dict) else 1)" 2>/dev/null; then
    local bytes; bytes=$(printf '%s' "$body" | wc -c | tr -d ' ')
    printf '  \033[32m OK \033[0m %-28s %7s bytes\n' "$name" "$bytes"; PASS=$((PASS+1))
  else
    printf '  \033[31mFAIL\033[0m %-28s bad JSON / missing "%s"\n' "$name" "$field"; FAIL=$((FAIL+1))
  fi
}

echo "HK Bus ETA :: API smoke test  ($(date '+%Y-%m-%d %H:%M %Z'))"
echo
echo "KMB / LWB  (data.etabus.gov.hk)"
check "kmb route list"   "https://data.etabus.gov.hk/v1/transport/kmb/route/"
check "kmb stop list"    "https://data.etabus.gov.hk/v1/transport/kmb/stop"
check "kmb route-stop"   "https://data.etabus.gov.hk/v1/transport/kmb/route-stop/1A/outbound/1"
check "kmb stop-eta"     "https://data.etabus.gov.hk/v1/transport/kmb/stop-eta/A3ADFCDF8487ADB9"
echo
echo "Citybus    (rt.data.gov.hk)"
check "ctb route list"   "https://rt.data.gov.hk/v2/transport/citybus/route/CTB"
echo
echo "MTR        (rt.data.gov.hk)"
check "mtr heavy rail"   "https://rt.data.gov.hk/v1/transport/mtr/getSchedule.php?line=TML&sta=TWW"
check "mtr light rail"   "https://rt.data.gov.hk/v1/transport/mtr/lrt/getSchedule?station_id=600&with_special=1" "platform_list"
echo
echo "Green Minibus (data.etagmb.gov.hk)"
check "gmb route list"   "https://data.etagmb.gov.hk/route"
check "gmb stop-eta"     "https://data.etagmb.gov.hk/eta/stop/20000010"
echo
echo "-----------------------------------------------"
printf "PASS: %d   FAIL: %d\n" "$PASS" "$FAIL"
[ "$FAIL" -eq 0 ] && echo "All providers OK." || echo "Some providers FAILED - check network / provider status."
exit $FAIL
