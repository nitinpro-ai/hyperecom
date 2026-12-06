#!/bin/bash
# Deploy the ApnaCity DEV stack to the homelab MicroK8s cluster (LAN-only, D-016).
# Runs FROM THE MAC. Prereqs: kubectl, sshpass, rsync; VPN must be OFF
# (SAP VPN blocks 192.168.2.x). Credentials: ~/work/homelab/cred.MD (never commit).
set -euo pipefail

CRED_FILE="${CRED_FILE:-$HOME/work/homelab/cred.MD}"
KUBECONFIG="${KUBECONFIG:-$HOME/work/homelab/kubeconfig/apnacee.yaml}"
export KUBECONFIG
VM=192.168.2.107
REGISTRY=$VM:32000
# Resolve the repo root from THIS script's own location, not the caller's CWD.
# ${BASH_SOURCE[0]} is reliable even when the script is launched from another
# directory or a background shell (a bare $0 is not) — this prevents the
# stale-source rsync bug (see CLUSTER.md: "Deploy gotcha — stale source").
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_DIR="$(cd "$SCRIPT_DIR/../../.." && pwd)"   # hyperecom repo root

UPASS=$(awk '/# Ubuntu Test Machine/{f=1} f&&/^password:/{print $2; exit}' "$CRED_FILE")
SSHP="sshpass -p $UPASS"
SSH="$SSHP ssh -o StrictHostKeyChecking=accept-new ubuntu@$VM"

step() { echo; echo "──── $* ────"; }

step "1/6 cluster addons (idempotent — skip if already enabled)"
$SSH 'test -f /tmp/apnacity-setup.done 2>/dev/null || (SUDO_PASS="$0" bash /tmp/apnacity-setup.sh <<< "$(cat)" )' <<< "$UPASS" >/dev/null 2>&1 || \
  $SSH "SUDO_PASS='$UPASS' nohup bash /tmp/apnacity-setup.sh >/tmp/apnacity-setup.log 2>&1; touch /tmp/apnacity-setup.done; grep -q SETUP_DONE /tmp/apnacity-setup.log" || true
$SSH 'microk8s status | grep -E "metrics-server|ingress|registry" | head -5'

step "2/6 namespace + data services (postgres/postgis, redis, minio)"
kubectl apply -f "$REPO_DIR/infrastructure/kubernetes/base/namespace.yaml"
kubectl apply -f "$REPO_DIR/infrastructure/kubernetes/data/"

ENV_FILE="${ENV_FILE:?Set ENV_FILE to your private cluster environment file}"
[ -s "$ENV_FILE" ] || { echo "Private ENV_FILE missing"; exit 1; }
step "3/6 secrets (private ENV_FILE)"
kubectl -n apnacity create secret generic apnacity-env \
  --from-env-file="$ENV_FILE" --dry-run=client -o yaml | kubectl apply -f -

step "4/6 build & push images (on the VM, via the local registry)"
$SSHP rsync -az --delete \
  --exclude node_modules --exclude .next --exclude .git --exclude dist --exclude .turbo \
  --exclude '*.tsbuildinfo' \
  "$REPO_DIR/" ubuntu@$VM:/tmp/hyperecom/

# Guard against the silent stale-source trap (CLUSTER.md gotcha #5): confirm the
# rsync actually delivered the current working tree to the VM BEFORE building,
# so the Docker layer cache can never rebuild old source behind a fresh digest.
$SSH 'test -f /tmp/hyperecom/pnpm-workspace.yaml' || {
  echo "❌ rsync did not deliver the repo to /tmp/hyperecom on the VM — aborting (check REPO_DIR / sshpass / VPN)."
  exit 1
}

$SSH "bash /tmp/build-images.sh /tmp/hyperecom" || {
  $SSHP scp "$REPO_DIR/infrastructure/kubernetes/scripts/build-images.sh" ubuntu@$VM:/tmp/build-images.sh
  $SSH "bash /tmp/build-images.sh /tmp/hyperecom"
}

step "5/6 app deployments"
kubectl apply -f "$REPO_DIR/infrastructure/kubernetes/apps/"
# Images are :latest with imagePullPolicy: Always, so `apply` reports "unchanged"
# and will NOT restart pods — force a rollout so the freshly pushed images run.
kubectl -n apnacity rollout restart deploy/api deploy/web deploy/seller-portal deploy/admin-portal

step "6/6 wait for rollout + verify"
kubectl -n apnacity rollout status deploy/postgres-minio 2>/dev/null || true
kubectl -n apnacity rollout status statefulset/postgres --timeout=180s || true
kubectl -n apnacity rollout status deploy/redis --timeout=120s
kubectl -n apnacity rollout status deploy/minio --timeout=180s || true
for d in api web seller-portal admin-portal; do
  kubectl -n apnacity rollout status deploy/$d --timeout=240s || echo "⚠️ $d not ready — check: kubectl -n apnacity get pods"
done

# MinIO buckets (idempotent)
kubectl -n apnacity exec deploy/minio -- sh -c \
  'mc alias set local http://localhost:9000 $MINIO_ROOT_USER $MINIO_ROOT_PASSWORD >/dev/null 2>&1; mc mb --ignore-existing local/apnacity-media; mc mb --ignore-existing local/apnacity-docs' || true

echo
echo "✅ DEV STACK DEPLOYED — LAN URLs:"
echo "   web      http://$VM:30280"
echo "   seller   http://$VM:30281"
echo "   admin    http://$VM:30282"
echo "   api      http://$VM:30400/v1/health"
echo "   postgres $VM:30432 (credentials: private environment)"
echo "   minio    http://$VM:30900 (console :30901; credentials: private environment)"
