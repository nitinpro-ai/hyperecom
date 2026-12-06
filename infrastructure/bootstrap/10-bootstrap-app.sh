#!/usr/bin/env bash
# ============================================================
# SECTION 2 — Bootstrap the ApnaCee application onto a ready
#             Kubernetes cluster (any cluster; registry-agnostic).
#
# Assumes Section 1 (or any equivalent) produced a working cluster
# with a reachable image registry. Run from the CONTROL machine.
#
#   ./10-bootstrap-app.sh            # uses ./env.bootstrap
#
# Steps: namespace → secret → data services (postgres/redis) →
#        build+push 4 images → apply apps → migrate DB → health wait.
# Seeding is Section 30-seed.sh (invoked by the orchestrator).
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

SSH_PASS="$(awk '/# Ubuntu Test Machine/{f=1} f&&/^password:/{print $2; exit}' "$CRED_FILE")"
SSH="sshpass -p $SSH_PASS ssh -o StrictHostKeyChecking=accept-new -o ConnectTimeout=10 ${TARGET_USER}@${TARGET_HOST}"
SCP="sshpass -p $SSH_PASS scp -o StrictHostKeyChecking=accept-new"

kubectl version --client >/dev/null 2>&1 || die "kubectl not found on control machine"
kubectl get nodes >/dev/null 2>&1 || die "cannot reach cluster via $KUBECONFIG — run Section 1 first"

log "1/6 namespace"
kubectl apply -f "${INFRA}/base/namespace.yaml"

log "2/6 app secret (apnacity-env) from config/env-dev.env.example"
$K8S delete secret apnacity-env --ignore-not-found
$K8S create secret generic apnacity-env \
  --from-env-file="${INFRA}/config/env-dev.env.example"

log "3/6 data services (postgres/postgis, redis, minio)"
kubectl apply -f "${INFRA}/data/"
$K8S rollout status statefulset/postgres --timeout=240s
$K8S rollout status deploy/redis --timeout=120s
# minio is optional (disk media driver) — don't fail the bootstrap on it
$K8S rollout status deploy/minio --timeout=120s || echo "⚠ minio not ready (expected if image unpullable — media uses disk driver)"

log "4/6 build + push images on the target (DOCKER_BUILDKIT=0 → schema v2)"
$SSH "test -d /tmp/hyperecom || mkdir -p /tmp/hyperecom"
$SSH_PASS rsync -az --delete \
  --exclude node_modules --exclude .next --exclude .git --exclude dist \
  --exclude .turbo --exclude '*.tsbuildinfo' \
  "${REPO_DIR}/" "${TARGET_USER}@${TARGET_HOST}:/tmp/hyperecom/" 2>/dev/null \
  || sshpass -p "$SSH_PASS" rsync -az --delete \
       --exclude node_modules --exclude .next --exclude .git --exclude dist \
       --exclude .turbo --exclude '*.tsbuildinfo' \
       "${REPO_DIR}/" "${TARGET_USER}@${TARGET_HOST}:/tmp/hyperecom/"
$SSH 'test -f /tmp/hyperecom/pnpm-workspace.yaml' || die "rsync did not deliver the repo to the target"
$SCP "${INFRA}/scripts/build-images.sh" "${TARGET_USER}@${TARGET_HOST}:/tmp/build-images.sh"
# build-images.sh hardcodes REGISTRY=192.168.2.107:32000; override via sed for portability.
$SSH "sed -i 's#^REG=.*#REG=\"${REGISTRY}\"#' /tmp/build-images.sh && bash /tmp/build-images.sh /tmp/hyperecom"

# For kind/k3s (no registry): import the just-built images directly.
case "${IMAGE_IMPORT}" in
  kind) for i in api web seller admin; do $SSH "docker save ${REGISTRY}/hyperecom-$i:latest | kind load image-archive /dev/stdin"; done;;
  k3s)  for i in api web seller admin; do $SSH "docker save ${REGISTRY}/hyperecom-$i:latest | sudo k3s ctr images import -"; done;;
esac

log "5/6 apply app deployments + force rollout (images are :latest / pullPolicy Always)"
kubectl apply -f "${INFRA}/apps/"
$K8S rollout restart deploy/api deploy/web deploy/seller-portal deploy/admin-portal
# Keep ReplicaSet history small to avoid disk pile-up across repeated bootstraps.
for d in api web seller-portal admin-portal; do
  $K8S patch deploy/$d -p '{"spec":{"revisionHistoryLimit":1}}' >/dev/null 2>&1 || true
done

log "5b/6 DB migrate (prisma migrate deploy) — run INSIDE the api pod"
# The api IMAGE already contains node v22, the Prisma CLI (in the pnpm store, not
# symlinked to .bin), the schema, and all migration SQL — and it already has
# DATABASE_URL in its env from the apnacity-env secret. The VM itself has no
# node/pnpm, so running migrate in-pod is the reliable, portable path.
# (Verified live 2026-12-04: a fresh Postgres needs this; the deploy script alone
#  does NOT migrate, which leaves every DB-backed endpoint returning HTTP 500.)
$K8S rollout status deploy/api --timeout=240s
PRISMA_CLI="$($K8S exec deploy/api -- sh -c 'ls -d /app/node_modules/.pnpm/prisma@*/node_modules/prisma/build/index.js 2>/dev/null | head -1' | tr -d '\r')"
if [ -n "$PRISMA_CLI" ]; then
  $K8S exec deploy/api -- sh -c "cd /app/packages/db && node '$PRISMA_CLI' migrate deploy --schema=/app/packages/db/prisma/schema.prisma" \
    && echo "✓ migrations applied" \
    || die "prisma migrate deploy failed inside api pod"
else
  echo "⚠ prisma CLI not found in api image — migrate manually (see DISASTER-RECOVERY.md §Migrate)"
fi

log "6/6 wait for app rollouts + health"
for d in api web seller-portal admin-portal; do
  $K8S rollout status deploy/$d --timeout=240s || echo "⚠ $d not ready — check: $K8S get pods"
done

echo
echo "✅ SECTION 2 DONE — ApnaCee app is deployed to namespace ${K8S_NAMESPACE}."
echo "   LAN:  http://${TARGET_HOST}:30400/v1/health  /  :30280 (web)  /  :30281 (seller)  /  :30282 (admin)"
