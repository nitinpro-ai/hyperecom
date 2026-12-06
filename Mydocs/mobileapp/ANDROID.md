# Android Development Environment — `android-dev`

Self-hosted React Native **Android** build environment on the homelab MicroK8s cluster
(`ubuntu-test`, `192.168.2.107`). Browser VS Code + SSH, persistent storage, real APK/AAB builds.

> Status: **Deployed & validated 2026-11-18** — all 12 validation checks passed, including a
> real sample `./gradlew assembleDebug` APK build and persistence-across-restart.

---

## What it is

| Property | Value |
|---|---|
| Namespace | `android-dev` |
| Workload | StatefulSet `android-dev` (1 replica) |
| Image | `localhost:32000/android-dev:1.0` (in-cluster registry) |
| Base | Ubuntu 24.04 |
| Toolchain | Node.js 22 LTS, npm, Git, Python 3, build-essential, **JDK 17**, **Android SDK** (cmdline-tools, platform-tools/adb, build-tools 34, platform android-34), Gradle (per-project wrapper), React Native Community CLI |
| IDE | code-server (VS Code in browser) 4.145.2 on :8080 |
| Shell | full Ubuntu CLI as non-root user `dev`, SSH on container port **2222** |

## Access

| Service | How |
|---|---|
| Browser IDE | `http://192.168.2.107:30180` (NodePort, LAN-only) |
| code-server password | `kubectl -n android-dev get secret android-dev-auth -o jsonpath='{.data.code-server-password}' \| base64 -d` — also saved locally at `mobile-dev/.secrets/android-dev-code-password.txt`. **Never commit/paste the value.** |
| SSH | `ssh -p 30122 dev@192.168.2.107` (key-based; your `~/.ssh/id_ed25519` is authorized). LAN-only NodePort, **not public**. |
| Port-forward (alt) | `kubectl -n android-dev port-forward svc/android-dev 8080:8080` → `http://localhost:8080` |

> `KUBECONFIG=/Users/D073341/work/homelab/kubeconfig/ubuntu-test.yaml` for all `kubectl`.
> LAN access to `192.168.2.x` is blocked while the SAP VPN is active.

## Persistent storage (survives pod restart/upgrade)

| PVC | Size | Mount | Holds |
|---|---|---|---|
| `android-projects` | 10Gi | `/home/dev/projects` | RN projects (multiple, side by side) |
| `android-sdk` | 20Gi | `/opt/android-sdk` | Android SDK (seeded from image on first boot) |
| `android-caches` | 10Gi | `/home/dev/.gradle` | Gradle caches |

Storage class `microk8s-hostpath`. Verified: a marker file survived a full pod delete/recreate.

## Build an APK / AAB

```bash
ssh -p 30122 dev@192.168.2.107          # or use the browser terminal
cd ~/projects
npx @react-native-community/cli init MyApp     # new project
cd MyApp/android
./gradlew assembleDebug                         # APK  -> app/build/outputs/apk/debug/
./gradlew bundleRelease                         # AAB  -> app/build/outputs/bundle/release/
```

## Deploy to a physical Android device

USB is **not** reachable from inside the cluster. Use **ADB over TCP/IP (wireless debugging)**:

1. On the phone: enable Developer Options → Wireless debugging, note its IP.
2. In the pod: `adb connect <phone-ip>:5555` then `adb devices`, `adb install app-debug.apk`.
   (Phone and node must be on the same LAN.)

## Multiple projects / more developers

- Multiple projects: just create more folders under `~/projects`.
- A second isolated developer: re-run `mobile-dev/scripts/deploy.sh` with a new release name
  (new StatefulSet + its own PVCs in this namespace), or replicate the namespace.

## Security controls

- Non-root user `dev` (uid 1001), `allowPrivilegeEscalation: false`, all capabilities dropped,
  seccomp `RuntimeDefault`, namespace PSA **baseline** (audit/warn restricted).
- SSH is **key-only** (no passwords); sshd runs unprivileged on 2222.
- Default-deny ingress NetworkPolicy; only code-server (from ingress ns) and SSH allowed.
- Namespace-scoped RBAC only. No hardcoded credentials — secrets generated at deploy time.

## Source of truth

All Dockerfiles, manifests, and scripts: `/Users/D073341/work/homelab/mobile-dev/android-dev/`
and `/Users/D073341/work/homelab/mobile-dev/scripts/`.

| Task | Command (from `mobile-dev/`) |
|---|---|
| Rebuild + push image | `./scripts/build-push.sh android` |
| (Re)deploy | `./scripts/deploy.sh android` |
| Validate | `./scripts/validate.sh android` |
