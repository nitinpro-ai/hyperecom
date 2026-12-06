#!/usr/bin/env bash
# ============================================================
# Deploy the dedicated ApnaCee Cloudflare tunnel connector
# (cloudflared) into the MicroK8s cluster (ns apnacity).
#
# Usage: ./scripts/deploy-tunnel.sh [token-file]
# Default token file: /Users/D073341/work/cline/cloudflare/apnacee-tunnel-token
#   (file must contain ONLY the tunnel token)
#
# PREREQUISITE (done once in the Cloudflare dashboard, by you):
#   Cloudflare Zero Trust -> Networks -> Tunnels -> Create tunnel "apnacee"
#   Public hostname: apnacee.rudicooli.com
#   Service:         http://web.apnacity.svc.cluster.local:80
#   Copy the tunnel token into the token file above.
#
# VPN must be OFF (SAP VPN blocks 192.168.2.x).
# ============================================================
set -euo pipefail
cd "$(dirname "$0")/.."   # -> infrastructure/kubernetes

export KUBECONFIG="${KUBECONFIG:-/Users/D073341/work/homelab/kubeconfig/apnacee.yaml}"
TOKEN_FILE="${1:-/Users/D073341/work/cline/cloudflare/apnacee-tunnel-token}"
NS=apnacity

if [ ! -f "$TOKEN_FILE" ]; then
  echo "ERROR: token file not found: $TOKEN_FILE"
  echo "Create the tunnel 'apnacee' in Cloudflare Zero Trust, then paste its token into that file."
  exit 1
fi

TOKEN="$(tr -d '[:space:]' < "$TOKEN_FILE")"
if [ -z "$TOKEN" ]; then
  echo "ERROR: token file is empty."
  exit 1
fi

echo "==> Creating/refreshing tunnel token secret..."
printf '%s' "$TOKEN" | kubectl -n "$NS" create secret generic apnacee-tunnel-token \
  --from-file=token=/dev/stdin --dry-run=client -o yaml | kubectl apply -f -

echo "==> Deploying cloudflared connector..."
kubectl apply -f tunnel/apnacee-tunnel.yaml
kubectl -n "$NS" rollout status deployment/apnacee-tunnel --timeout=180s

echo "==> Connector logs (should show 'Registered tunnel connection'):"
sleep 3
kubectl -n "$NS" logs deploy/apnacee-tunnel --tail=8

echo
echo "==> Done. Once DNS propagates, visit: https://apnacee.rudicooli.com"
