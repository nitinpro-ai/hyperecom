#!/bin/bash
# dev-sync.sh — fast source sync for the ApnaCity DEV OVERLAY (watch mode).
# Runs FROM THE MAC. Pushes your working tree to the VM's /tmp/hyperecom (which
# the dev pods bind-mount) so `tsx watch` / `next dev` pick the change up in
# seconds — NO image rebuild, NO rollout. VPN must be OFF.
#
# Usage:
#   bash infrastructure/kubernetes/scripts/dev-sync.sh            # sync only (watch auto-reloads)
#   bash infrastructure/kubernetes/scripts/dev-sync.sh --restart  # also restart (needed after dep changes)
set -euo pipefail

CRED_FILE="${CRED_FILE:-$HOME/work/homelab/cred.MD}"
KUBECONFIG="${KUBECONFIG:-$HOME/work/homelab/kubeconfig/apnacee.yaml}"
export KUBECONFIG
VM=192.168.2.107
# Resolve repo root from THIS script's location (never the caller's CWD).
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_DIR="$(cd "$SCRIPT_DIR/../../.." && pwd)"

UPASS=$(awk '/# Ubuntu Test Machine/{f=1} f&&/^password:/{print $2; exit}' "$CRED_FILE")
SSHP="sshpass -p $UPASS"
SSH="$SSHP ssh -o StrictHostKeyChecking=accept-new ubuntu@$VM"

echo "──── syncing source → VM:/tmp/hyperecom (keeping node_modules) ────"
# NOTE: unlike deploy-dev.sh, we do NOT --delete node_modules — the dev pods'
# installed deps live in the mounted tree and must persist. We still exclude the
# local Mac node_modules/.next/dist so they don't clobber the VM's installed set.
$SSHP rsync -az \
  --exclude node_modules --exclude .next --exclude .git --exclude dist --exclude .turbo \
  --exclude '*.tsbuildinfo' \
  "$REPO_DIR/" ubuntu@$VM:/tmp/hyperecom/

# Confirm the sync landed (same guard as deploy-dev.sh).
$SSH 'test -f /tmp/hyperecom/pnpm-workspace.yaml' || {
  echo "❌ sync did not land on the VM — aborting (check sshpass / VPN)."; exit 1; }

if [ "${1:-}" = "--restart" ]; then
  echo "──── restarting dev deployments (dependency change) ────"
  kubectl -n apnacity rollout restart deploy/api deploy/seller-portal
  kubectl -n apnacity rollout status deploy/api --timeout=180s || true
  kubectl -n apnacity rollout status deploy/seller-portal --timeout=180s || true
else
  echo "✅ synced. tsx watch / next dev will hot-reload. (Pass --restart after dependency changes.)"
fi
