# iOS Development Environment — `ios-dev`

Self-hosted React Native **iOS** editor + **remote build trigger** on the homelab MicroK8s
cluster (`ubuntu-test`, `192.168.2.107`). Browser VS Code + SSH, persistent storage.

> **Important:** the iOS/Xcode toolchain does **not** run on Linux. This namespace edits the
> React Native JS/TS source and **triggers iOS builds on a separate macOS machine with Xcode**
> over SSH/fastlane. No native iOS compilation happens in-cluster — by design.
>
> Status: **Deployed & validated 2026-11-18** — health, storage, code-server, toolchain and
> persistence-across-restart all passed. The macOS build link is a **placeholder** until Mac
> details are provided (see below).

---

## What it is

| Property | Value |
|---|---|
| Namespace | `ios-dev` |
| Workload | StatefulSet `ios-dev` (1 replica) |
| Image | `localhost:32000/ios-dev:1.0` (in-cluster registry) |
| Base | Ubuntu 24.04 |
| Toolchain | Node.js 22 LTS, npm, Git, Python 3, build tools, React Native Community CLI, **fastlane** (client), SSH client + rsync — **no** JDK/Android SDK |
| IDE | code-server (VS Code in browser) 4.145.2 on :8080 |
| Shell | full Ubuntu CLI as non-root user `dev`, SSH on container port **2222** |

## Access

| Service | How |
|---|---|
| Browser IDE | `http://192.168.2.107:30181` (NodePort, LAN-only) |
| code-server password | `kubectl -n ios-dev get secret ios-dev-auth -o jsonpath='{.data.code-server-password}' \| base64 -d` — also saved locally at `mobile-dev/.secrets/ios-dev-code-password.txt`. **Never commit/paste the value.** |
| SSH | `ssh -p 30123 dev@192.168.2.107` (key-based; your `~/.ssh/id_ed25519` is authorized). LAN-only NodePort, **not public**. |
| Port-forward (alt) | `kubectl -n ios-dev port-forward svc/ios-dev 8081:8080` → `http://localhost:8081` |

> `KUBECONFIG=/Users/D073341/work/homelab/kubeconfig/ubuntu-test.yaml` for all `kubectl`.
> LAN access to `192.168.2.x` is blocked while the SAP VPN is active.

## Persistent storage (survives pod restart/upgrade)

| PVC | Size | Mount | Holds |
|---|---|---|---|
| `ios-projects` | 8Gi | `/home/dev/projects` | RN projects (shared JS/TS source) |
| `ios-caches` | 7Gi | `/home/dev/.cache` | npm / tool caches |

Storage class `microk8s-hostpath`. Verified: a marker file survived a full pod delete/recreate.

## Remote iOS build flow (to be wired to your Mac)

```
ios-dev pod (edit RN source, run trigger)  --SSH/fastlane-->  macOS + Xcode  -->  .ipa
```

The pod mounts an **optional** secret `ios-mac-build`. When present, the entrypoint installs the
Mac's SSH key at `~/.ssh/mac_build_key`. Until you provide Mac details, the secret is absent and
the pod logs: *"ios-mac-build secret not mounted; remote iOS builds unconfigured"* — this is
expected and does not affect the editor.

### To enable (when the macOS/Xcode machine is available)

```bash
# 1. create the secret with the Mac's host, user and an SSH private key authorized on it:
kubectl -n ios-dev create secret generic ios-mac-build \
  --from-literal=mac_host=<MAC_IP_OR_HOST> \
  --from-literal=mac_user=<MAC_USER> \
  --from-file=mac_ssh_key=/path/to/mac_build_key   # private key, kept out of git

# 2. restart the pod to pick it up:
kubectl -n ios-dev delete pod ios-dev-0

# 3. from inside the pod, trigger a build on the Mac, e.g.:
ssh -i ~/.ssh/mac_build_key <MAC_USER>@<MAC_IP> \
  'cd ~/path/to/MyApp/ios && fastlane build'      # or: xcodebuild ... archive
```

On the **Mac** side (one-time): install Xcode + command line tools, `gem install fastlane`,
set up a `fastlane` lane (`gym`/`build_app`) and code-signing. Keep provisioning profiles and
signing certs on the Mac only.

## Security controls

Same posture as `android-dev`: non-root `dev` (uid 1001), no privilege escalation, all caps
dropped, seccomp `RuntimeDefault`, baseline PSA, key-only SSH on 2222, default-deny ingress
NetworkPolicy, namespace-scoped RBAC, no hardcoded credentials (secrets generated at deploy;
Mac key supplied via secret, never baked into the image).

## Source of truth

All Dockerfiles, manifests, and scripts: `/Users/D073341/work/homelab/mobile-dev/ios-dev/`
and `/Users/D073341/work/homelab/mobile-dev/scripts/`.

| Task | Command (from `mobile-dev/`) |
|---|---|
| Rebuild + push image | `./scripts/build-push.sh ios` |
| (Re)deploy | `./scripts/deploy.sh ios` |
| Validate | `./scripts/validate.sh ios` |
