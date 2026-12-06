#!/usr/bin/env bash
# ============================================================
# VERIFY — full PASS/FAIL acceptance check for an ApnaCee deploy.
#   ./40-verify.sh            # uses ./env.bootstrap
# Exit 0 only if every critical check passes.
# ============================================================
set -uo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=/dev/null
source "${ENV_FILE:-$HERE/env.bootstrap}"
export KUBECONFIG="${KUBECONFIG_OUT}"
K8S="kubectl -n ${K8S_NAMESPACE}"
SSH_PASS="$(awk '/# Ubuntu Test Machine/{f=1} f&&/^password:/{print $2; exit}' "$CRED_FILE")"
SSH="sshpass -p $SSH_PASS ssh -o StrictHostKeyChecking=accept-new -o ConnectTimeout=8 ${TARGET_USER}@${TARGET_HOST}"

PASS=0; FAIL=0
ok()  { printf '  \033[1;32m✓\033[0m %s\n' "$*"; PASS=$((PASS+1)); }
bad() { printf '  \033[1;31m✗\033[0m %s\n' "$*"; FAIL=$((FAIL+1)); }

echo "── cluster pods ──"
$K8S get pods 2>/dev/null | grep -vE 'minio' | tail -n +2 | while read -r line; do echo "  $line"; done

echo "── LAN NodePorts (from target) ──"
# SSH curls can blip transiently — retry up to 3x before declaring failure.
sshc() { local out; for _ in 1 2 3; do out="$($SSH "$1" 2>/dev/null)"; [ -n "$out" ] && { echo "$out"; return; }; sleep 2; done; echo "$out"; }
h="$(sshc "curl -s -m5 http://127.0.0.1:30400/v1/health")"
echo "$h" | grep -q '"ok"' && ok "api :30400 health" || bad "api :30400 health ($h)"
c="$(sshc "curl -s -m5 -o /dev/null -w '%{http_code}' http://127.0.0.1:30280/")"
[ "$c" = "200" ] && ok "web :30280 ($c)" || bad "web :30280 ($c)"
c="$(sshc "curl -s -m5 -o /dev/null -w '%{http_code}' http://127.0.0.1:30281/seller/")"
[ "$c" = "200" ] || [ "$c" = "308" ] && ok "seller :30281 ($c)" || bad "seller :30281 ($c)"
# proxy checks: web/seller must proxy /v1 to api (rewrites()), NOT return HTML
p="$(sshc "curl -s -m5 http://127.0.0.1:30280/v1/health")"
echo "$p" | grep -q '"ok"' && ok "web rewrites() /v1 proxy" || bad "web /v1 proxy (got: ${p:0:40})"

echo "── public (Cloudflare tunnel) ──"
h="$(curl -s -m10 "https://${DOMAIN}/v1/health" 2>/dev/null)"
echo "$h" | grep -q '"ok"' && ok "https://${DOMAIN}/v1/health" || bad "public /v1/health ($h)"
c="$(curl -s -m10 -o /dev/null -w '%{http_code}' "https://${DOMAIN}/" 2>/dev/null)"
[ "$c" = "200" ] && ok "https://${DOMAIN}/ ($c)" || bad "public / ($c)"

echo "── data (seeded?) ──"
cat="$(curl -s -m10 "https://${DOMAIN}/v1/categories" 2>/dev/null)"
echo "$cat" | grep -q '\[' && ok "categories endpoint returns data" || bad "categories ($cat)"

echo
echo "RESULT: ${PASS} passed, ${FAIL} failed"
[ "$FAIL" -eq 0 ] && echo "✅ ACCEPTANCE PASS" || { echo "❌ ACCEPTANCE FAIL"; exit 1; }
