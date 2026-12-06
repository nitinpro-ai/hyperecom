#!/usr/bin/env bash
# ============================================================
# SECTION 3 — Cloudflare tunnel connector + DNS, pointing the
#             public DOMAIN at this cluster's web service.
#
#   ./20-deploy-tunnel.sh            # uses ./env.bootstrap
#
# Deploys the cloudflared connector into the cluster, sets the tunnel
# ingress via the Cloudflare API (idempotent, full clean array), and
# ensures the proxied DNS CNAMEs exist. Token values are never printed.
#
# PREREQ (one-time, in Cloudflare Zero Trust): tunnel "apnacee" exists and
# its token is in $CF_TUNNEL_TOKEN_FILE.
# ============================================================
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=/dev/null
source "${ENV_FILE:-$HERE/env.bootstrap}"
log() { printf '\n\033[1;36m──── %s ────\033[0m\n' "$*"; }
die() { printf '\033[1;31m✗ %s\033[0m\n' "$*" >&2; exit 1; }

export KUBECONFIG="${KUBECONFIG_OUT}"
K8S="kubectl -n ${K8S_NAMESPACE}"
INFRA="${REPO_DIR}/infrastructure/kubernetes"

[ -s "$CF_TUNNEL_TOKEN_FILE" ] || die "tunnel token file missing: $CF_TUNNEL_TOKEN_FILE"
[ -s "$CF_API_TOKEN_FILE" ]    || die "cloudflare api token file missing: $CF_API_TOKEN_FILE"
TTOKEN="$(tr -d '[:space:]' < "$CF_TUNNEL_TOKEN_FILE")"
APITOKEN="$(tr -d '[:space:]' < "$CF_API_TOKEN_FILE")"
CFH=(-H "Authorization: Bearer ${APITOKEN}" -H "Content-Type: application/json")
API="https://api.cloudflare.com/client/v4"

log "1/4 connector secret + deployment (cloudflared) in cluster"
printf '%s' "$TTOKEN" | $K8S create secret generic apnacee-tunnel-token \
  --from-file=token=/dev/stdin --dry-run=client -o yaml | kubectl apply -f -
kubectl apply -f "${INFRA}/tunnel/apnacee-tunnel.yaml"
$K8S rollout status deployment/apnacee-tunnel --timeout=180s

log "2/4 set tunnel ingress (full clean array — no duplicates)"
read -r -d '' INGRESS <<JSON || true
{"config":{"ingress":[
  {"hostname":"${DOMAIN}","path":"/v1(/.*)?$","service":"http://api.${K8S_NAMESPACE}.svc.cluster.local:80"},
  {"hostname":"${DOMAIN}","path":"/seller(/.*)?$","service":"http://seller-portal.${K8S_NAMESPACE}.svc.cluster.local:80"},
  {"hostname":"${DOMAIN}","path":"/sell","service":"http://seller-portal.${K8S_NAMESPACE}.svc.cluster.local:80"},
  {"hostname":"${DOMAIN}","service":"http://web.${K8S_NAMESPACE}.svc.cluster.local:80"},
  {"hostname":"admin.${DOMAIN#*.}","service":"http://admin-portal.${K8S_NAMESPACE}.svc.cluster.local:80"},
  {"hostname":"seller.${DOMAIN#*.}","service":"http://seller-portal.${K8S_NAMESPACE}.svc.cluster.local:80"},
  {"hostname":"api.${DOMAIN#*.}","service":"http://api.${K8S_NAMESPACE}.svc.cluster.local:80"},
  {"hostname":"*.${DOMAIN#*.}","service":"http://web.${K8S_NAMESPACE}.svc.cluster.local:80"},
  {"service":"http_status:404"}
]}}
JSON
curl -s -X PUT "${API}/accounts/${CF_ACCOUNT_ID}/cfd_tunnel/${CF_TUNNEL_ID}/configurations" \
  "${CFH[@]}" --data "${INGRESS}" | grep -q '"success":true' \
  && echo "✓ ingress set" || die "failed to set tunnel ingress (check API token perms)"

log "3/4 ensure proxied DNS CNAMEs → tunnel"
ensure_cname() {
  local name="$1" target="${CF_TUNNEL_ID}.cfargotunnel.com"
  local existing; existing="$(curl -s "${API}/zones/${CF_ZONE_ID}/dns_records?name=${name}&type=CNAME" "${CFH[@]}")"
  local id; id="$(echo "$existing" | sed -n 's/.*"id":"\([a-f0-9]*\)".*/\1/p' | head -1)"
  local body="{\"type\":\"CNAME\",\"name\":\"${name}\",\"content\":\"${target}\",\"proxied\":true}"
  if [ -n "$id" ]; then
    curl -s -X PUT "${API}/zones/${CF_ZONE_ID}/dns_records/${id}" "${CFH[@]}" --data "$body" >/dev/null && echo "✓ updated CNAME $name"
  else
    curl -s -X POST "${API}/zones/${CF_ZONE_ID}/dns_records" "${CFH[@]}" --data "$body" >/dev/null && echo "✓ created CNAME $name"
  fi
}
ensure_cname "${DOMAIN}"
ensure_cname "*.${DOMAIN#*.}"

log "4/4 verify public endpoint"
sleep 5
code="$(curl -s -o /dev/null -w '%{http_code}' "https://${DOMAIN}/")"
health="$(curl -s "https://${DOMAIN}/v1/health")"
echo "https://${DOMAIN}/        -> ${code}"
echo "https://${DOMAIN}/v1/health -> ${health}"
echo "$health" | grep -q '"ok"' && echo "✅ SECTION 3 DONE — tunnel live" || echo "⚠ public health not OK yet — DNS may still be propagating"
