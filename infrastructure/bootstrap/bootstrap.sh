#!/usr/bin/env bash
# ============================================================
# ApnaCee ONE-COMMAND BOOTSTRAP / DISASTER RECOVERY
#
# From a bare Ubuntu host to a fully live ApnaCee behind the
# Cloudflare tunnel, in one command:
#
#   cp env.bootstrap.example env.bootstrap   # edit TARGET_HOST etc.
#   ./bootstrap.sh                            # run everything
#
# Or run phases selectively:
#   ./bootstrap.sh --from app       # skip Ubuntu/K8s provisioning
#   ./bootstrap.sh --only verify
#   ./bootstrap.sh --skip-tunnel
#
# Phases:  provision (Section 1) → app (Section 2) → seed → tunnel (Section 3) → verify
# Each phase script is idempotent and re-runnable on its own.
# ============================================================
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ENV_FILE="${ENV_FILE:-$HERE/env.bootstrap}"
export ENV_FILE
[ -f "$ENV_FILE" ] || { echo "✗ $ENV_FILE not found. Run: cp env.bootstrap.example env.bootstrap && edit it."; exit 1; }

FROM="provision"; ONLY=""; SKIP_TUNNEL=0
while [ $# -gt 0 ]; do
  case "$1" in
    --from) FROM="$2"; shift 2;;
    --only) ONLY="$2"; shift 2;;
    --skip-tunnel) SKIP_TUNNEL=1; shift;;
    *) echo "unknown arg: $1"; exit 1;;
  esac
done

run() { echo; echo "========================================================"; echo "  PHASE: $1"; echo "========================================================"; bash "$HERE/$2"; }

order=(provision app seed tunnel verify)
declare -A script=( [provision]=00-provision-ubuntu.sh [app]=10-bootstrap-app.sh [seed]=30-seed.sh [tunnel]=20-deploy-tunnel.sh [verify]=40-verify.sh )

if [ -n "$ONLY" ]; then
  run "$ONLY" "${script[$ONLY]}"; exit $?
fi

started=0
for p in "${order[@]}"; do
  [ "$p" = "$FROM" ] && started=1
  [ "$started" -eq 1 ] || continue
  [ "$p" = "tunnel" ] && [ "$SKIP_TUNNEL" -eq 1 ] && { echo "(skipping tunnel)"; continue; }
  run "$p" "${script[$p]}"
done

echo
echo "🎉 ApnaCee bootstrap complete."
