#!/usr/bin/env bash
# ============================================================
# SECTION 1 — Provision a bare Ubuntu host into a working
#             single-node Kubernetes (MicroK8s) node for ApnaCee.
#
# Idempotent: safe to re-run. Run from the CONTROL machine (the Mac);
# it drives the target over SSH. VPN must be OFF for 192.168.2.x.
#
#   ./00-provision-ubuntu.sh            # uses ./env.bootstrap
#   TARGET_HOST=1.2.3.4 ./00-provision-ubuntu.sh
#
# Requirements on the control machine: sshpass, ssh, scp.
# Requirements on the target: fresh Ubuntu 22.04/24.04, snapd, internet.
# ============================================================
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=/dev/null
source "${ENV_FILE:-$HERE/env.bootstrap}"

log() { printf '\n\033[1;36m──── %s ────\033[0m\n' "$*"; }
die() { printf '\033[1;31m✗ %s\033[0m\n' "$*" >&2; exit 1; }

# --- read credentials from the cred file (never hardcoded) ---
SSH_PASS="$(awk '/# Ubuntu Test Machine/{f=1} f&&/^password:/{print $2; exit}' "$CRED_FILE")"
ROOT_PASS="$(awk '/# Ubuntu Test Machine/{f=1} f&&/^root_password:/{print $2; exit}' "$CRED_FILE")"
[ -n "$SSH_PASS" ] || die "could not read SSH password from $CRED_FILE (Ubuntu Test Machine → password)"

SSH="sshpass -p $SSH_PASS ssh -o StrictHostKeyChecking=accept-new -o ConnectTimeout=10 ${TARGET_USER}@${TARGET_HOST}"

# Run a command as root on the target. Prefers passwordless sudo; falls back to
# `su -c` with the root password (works even before NOPASSWD sudo is configured).
asroot() {
  local cmd="$*"
  if $SSH 'sudo -n true' 2>/dev/null; then
    $SSH "sudo bash -c '$cmd'"
  else
    $SSH "echo '$ROOT_PASS' | su -c \"$cmd\" root"
  fi
}

log "0/7 connectivity check"
$SSH 'echo ok; . /etc/os-release; echo "OS: $PRETTY_NAME"; echo "CPU: $(nproc)  MEM: $(free -h | awk "/Mem:/{print \$2}")"' \
  || die "cannot SSH to ${TARGET_USER}@${TARGET_HOST} — check VPN OFF, host up, creds"

log "1/7 passwordless sudo for ${TARGET_USER} (so the rest is scriptable)"
if ! $SSH 'sudo -n true' 2>/dev/null; then
  # Write the sudoers drop-in as root via su, then validate it.
  cat > /tmp/_apnacee_nopasswd.sh <<EOS
#!/bin/bash
echo "${TARGET_USER} ALL=(ALL) NOPASSWD:ALL" > /etc/sudoers.d/90-${TARGET_USER}-nopasswd
chmod 440 /etc/sudoers.d/90-${TARGET_USER}-nopasswd
visudo -c -f /etc/sudoers.d/90-${TARGET_USER}-nopasswd
EOS
  sshpass -p "$SSH_PASS" scp -o StrictHostKeyChecking=accept-new /tmp/_apnacee_nopasswd.sh "${TARGET_USER}@${TARGET_HOST}:/tmp/_apnacee_nopasswd.sh"
  $SSH "echo '$ROOT_PASS' | su -c 'bash /tmp/_apnacee_nopasswd.sh' root"
  rm -f /tmp/_apnacee_nopasswd.sh
fi
$SSH 'sudo -n id' | grep -q 'uid=0' && echo "✓ passwordless sudo active" || die "NOPASSWD sudo setup failed"

log "2/7 base packages + snapd"
asroot 'apt-get update -y && apt-get install -y snapd curl ca-certificates rsync && systemctl enable --now snapd.socket'

log "3/7 install MicroK8s (classic snap) + join group"
$SSH 'command -v microk8s >/dev/null 2>&1' || asroot 'snap install microk8s --classic'
asroot "usermod -aG microk8s ${TARGET_USER} || true"
asroot 'microk8s status --wait-ready --timeout 300'

log "4/7 enable addons (dns, hostpath-storage, registry, ingress, metrics-server, helm3)"
asroot 'microk8s enable dns hostpath-storage registry ingress metrics-server helm3'

log "5/7 Docker + insecure-registry (for local registry push)"
$SSH 'command -v docker >/dev/null 2>&1' || asroot 'apt-get install -y docker.io && systemctl enable --now docker'
# daemon.json with the target's own registry as insecure (schema-v2 push path)
cat > /tmp/_daemon.json <<EOS
{"insecure-registries":["${TARGET_HOST}:32000","localhost:32000"]}
EOS
sshpass -p "$SSH_PASS" scp -o StrictHostKeyChecking=accept-new /tmp/_daemon.json "${TARGET_USER}@${TARGET_HOST}:/tmp/_daemon.json"
asroot 'mkdir -p /etc/docker && cp /tmp/_daemon.json /etc/docker/daemon.json && systemctl restart docker'
rm -f /tmp/_daemon.json
$SSH 'docker info 2>/dev/null | grep -A3 "Insecure Registries"' || true

log "6/7 kernel tuning + journald cap (prevents OOM build crashes + log bloat)"
cat > /tmp/_sysctl.conf <<'EOS'
vm.swappiness=10
vm.overcommit_memory=0
vm.oom_kill_allocating_task=1
fs.inotify.max_user_watches=524288
EOS
sshpass -p "$SSH_PASS" scp -o StrictHostKeyChecking=accept-new /tmp/_sysctl.conf "${TARGET_USER}@${TARGET_HOST}:/tmp/_sysctl.conf"
asroot 'cp /tmp/_sysctl.conf /etc/sysctl.d/99-hyperecom.conf && sysctl -p /etc/sysctl.d/99-hyperecom.conf'
asroot 'mkdir -p /etc/systemd/journald.conf.d && printf "[Journal]\nSystemMaxUse=200M\n" > /etc/systemd/journald.conf.d/size-limit.conf && systemctl restart systemd-journald'
rm -f /tmp/_sysctl.conf

log "7/7 wait for core pods + fetch kubeconfig to control machine"
asroot 'microk8s kubectl -n kube-system rollout status deploy/coredns --timeout=180s' || true
asroot 'microk8s kubectl -n container-registry rollout status deploy/registry --timeout=180s' || true
mkdir -p "$(dirname "$KUBECONFIG_OUT")"
$SSH 'sudo microk8s config' > "$KUBECONFIG_OUT"
[ -s "$KUBECONFIG_OUT" ] || die "fetched kubeconfig is empty"

echo
echo "✅ SECTION 1 DONE — Ubuntu ${TARGET_HOST} is now a K8s node."
echo "   kubeconfig: $KUBECONFIG_OUT"
echo "   verify:  KUBECONFIG=$KUBECONFIG_OUT kubectl get nodes"
KUBECONFIG="$KUBECONFIG_OUT" kubectl get nodes 2>/dev/null || true
