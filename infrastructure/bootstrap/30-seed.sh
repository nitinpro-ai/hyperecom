#!/usr/bin/env bash
# ============================================================
# SEED — populate a fresh ApnaCee DB (idempotent) OR restore a dump.
#
#   ./30-seed.sh            # uses ./env.bootstrap (SEED_MODE=fresh|restore)
#
# fresh:   geography (prisma/seed.ts) + demo accounts + rich seed.
# restore: psql-restore from $PG_RESTORE_FILE (skips the seed scripts).
#
# Runs the TS seeders on the target (where the repo + node are staged by
# Section 2), pointing DATABASE_URL at the in-cluster postgres. The demo
# account hash MUST use the live OTP_HASH_PEPPER from the apnacity-env secret.
# ============================================================
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=/dev/null
source "${ENV_FILE:-$HERE/env.bootstrap}"
log() { printf '\n\033[1;36m──── %s ────\033[0m\n' "$*"; }
die() { printf '\033[1;31m✗ %s\033[0m\n' "$*" >&2; exit 1; }

export KUBECONFIG="${KUBECONFIG_OUT}"
K8S="kubectl -n ${K8S_NAMESPACE}"
SSH_PASS="$(awk '/# Ubuntu Test Machine/{f=1} f&&/^password:/{print $2; exit}' "$CRED_FILE")"

if [ "${SEED_MODE}" = "restore" ]; then
  [ -s "${PG_RESTORE_FILE}" ] || die "SEED_MODE=restore but PG_RESTORE_FILE is empty/missing"
  PGPASS="$($K8S get secret apnacity-env -o jsonpath='{.data.DATABASE_URL}' | base64 -d | sed -E 's#.*://[^:]+:([^@]+)@.*#\1#')"
  PGIP="$($K8S get pod postgres-0 -o jsonpath='{.status.podIP}')"
  log "restoring DB from ${PG_RESTORE_FILE}"
  sshpass -p "$SSH_PASS" scp -o StrictHostKeyChecking=accept-new "${PG_RESTORE_FILE}" "${TARGET_USER}@${TARGET_HOST}:/tmp/restore.sql"
  sshpass -p "$SSH_PASS" ssh -o StrictHostKeyChecking=accept-new "${TARGET_USER}@${TARGET_HOST}" \
    "docker run --rm -e PGPASSWORD='${PGPASS}' -v /tmp/restore.sql:/r.sql postgres:16 psql -h ${PGIP} -U apnacity -d apnacity -f /r.sql" \
    && echo "✓ restore complete"
  exit 0
fi

# ---- fresh seed: run TS seeders INSIDE the api pod (the VM has no node/pnpm;
#      @apnacity/db & @prisma/client only resolve from the image's workspace).
TSX="$($K8S exec deploy/api -- sh -c 'ls /app/node_modules/.pnpm/tsx@*/node_modules/tsx/dist/cli.mjs 2>/dev/null | head -1' | tr -d '\r')"
POD="$($K8S get pod -l app=api -o jsonpath='{.items[0].metadata.name}')"
[ -n "$TSX" ] || die "tsx not found in api image — cannot run TS seeders"

log "1/3 geography seed (prisma/seed.ts — already in image, under packages/db)"
$K8S exec deploy/api -- sh -c "cd /app/packages/db && node '$TSX' prisma/seed.ts" \
  && echo "✓ geography seeded" || echo "⚠ geography seed failed"

log "2/3 demo accounts (copy into pod; run from apps/api so @apnacity/db + ./src/auth resolve)"
# Rewrite the crypto import for the in-pod location (repo: ../apps/api/src → pod: ./src).
tmp_demo="$(mktemp)"
sed 's#\.\./apps/api/src/auth/auth.crypto#./src/auth/auth.crypto#' "${REPO_DIR}/infrastructure/seed-demo-accounts.ts" > "$tmp_demo"
$K8S cp "$tmp_demo" "${K8S_NAMESPACE}/${POD}:/app/apps/api/seed-demo-accounts.ts"
rm -f "$tmp_demo"
$K8S exec deploy/api -- sh -c "cd /app/apps/api && DEMO_PASSWORD='${DEMO_PASSWORD}' node '$TSX' seed-demo-accounts.ts" \
  && echo "✓ demo accounts seeded" || echo "⚠ demo-account seed failed"

log "3/3 rich catalogue (copy into pod; run from packages/db so @prisma/client resolves)"
$K8S cp "${REPO_DIR}/infrastructure/seed-rich.ts" "${K8S_NAMESPACE}/${POD}:/app/packages/db/seed-rich.ts"
$K8S exec deploy/api -- sh -c "cd /app/packages/db && node '$TSX' seed-rich.ts" \
  && echo "✓ rich catalogue seeded" || echo "⚠ rich seed skipped/failed (non-fatal)"

echo
echo "✅ SEED DONE (mode=${SEED_MODE})."
echo "   Demo logins: demo_customer@apnacity.dev / demo_seller@apnacity.dev  (pw: ${DEMO_PASSWORD})"
