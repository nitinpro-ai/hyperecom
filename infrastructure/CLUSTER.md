# ApnaCity Infrastructure State (CLUSTER.md)

> **Current state (2026-12-06):** [LIVE-STATUS](../docs/LIVE-STATUS.md) and [HANDOFF](../docs/HANDOFF.md) supersede old exposure/capacity/status paragraphs below. Public seller/API path routing and shop wildcard are already configured; do not replace them based on historical LAN-only guidance. Current kubeconfig: `/Users/D073341/work/homelab/kubeconfig/apnacee.yaml`.


> **DURABLE MEMORY — read this before touching the cluster.** Any session (any
> model/agent/human) must treat this file as the source of truth for the dev
> environment. Update it after every infrastructure change + commit.
> Last updated: 2026-11-18 · **Status: COMPLETE CLICKABLE DEV SITE LIVE ✅** — all 32 modules + full customer UI (home/login/register/search/cart/checkout/orders) + seller portal (login/register/KYC/shop/product-upload) deployed. **Front page fully interactive** (working city picker, category chips → `/search?q=`, hero/See-all links, **data-driven shop cards** → `/search?shopId=` — no inert elements, no demo fallback). **Email+mobile registration live** on web + seller portal (`POST /auth/register`, `POST /auth/login`; scrypt password; CUSTOMER role). **CORS enabled** on the API (allowlist via `CORS_ORIGINS`) — browser logins work. Empty-query search now **browse-lists** all active listings (powers the "All" chip + shop browse). **Demo logins seeded** (see "Demo / test accounts" below). Rich seed: 6 categories, 8 shops, 26 products. All verified live (browser + curl).

## Bootstrap / Disaster Recovery — rebuild from scratch (added 2026-12-04)

If the VM, cluster, or XCP-ng host is lost, **`infrastructure/bootstrap/`** rebuilds ApnaCee
from a bare Ubuntu host to the live site in one command. It is the authoritative recovery path;
`deploy-dev.sh` (below) assumes an already-provisioned cluster + existing schema and does **not**
provision Kubernetes or run migrations.

```bash
cd infrastructure/bootstrap
cp env.bootstrap.example env.bootstrap      # edit TARGET_HOST, DOMAIN, REGISTRY
./bootstrap.sh                               # bare Ubuntu → live apnacee.rudicooli.com
```

Phases (each script is idempotent; run selectively with `--from`, `--only`, `--skip-tunnel`):

| Phase | Script | Does |
|-------|--------|------|
| 1 provision | `00-provision-ubuntu.sh` | bare Ubuntu → K8s: NOPASSWD sudo, MicroK8s + addons, Docker insecure-registry, kernel tuning, fetch kubeconfig |
| 2 app | `10-bootstrap-app.sh` | namespace → `apnacity-env` secret → postgres/redis → build+push 4 images (`DOCKER_BUILDKIT=0`) → **`prisma migrate deploy` IN the api pod** → apply apps |
| seed | `30-seed.sh` | geography + demo accounts + rich catalogue (run in-pod) — or `SEED_MODE=restore` from a `pg_dump` |
| 3 tunnel | `20-deploy-tunnel.sh` | cloudflared connector + Cloudflare API ingress + DNS CNAMEs → `apnacee.rudicooli.com` |
| verify | `40-verify.sh` | 7-check acceptance (NodePorts, rewrites proxy, public URL, seeded data) |

**Full runbook + all gotchas:** [`infrastructure/bootstrap/DISASTER-RECOVERY.md`](bootstrap/DISASTER-RECOVERY.md).
Registry-agnostic (MicroK8s `:32000`, a real registry, or kind/k3s direct import via `IMAGE_IMPORT`).
Credentials (SSH/root, Cloudflare tokens) are read at run time from the homelab files — never hardcoded.
`env.bootstrap` is git-ignored. **Verified live 2026-12-04: `40-verify.sh` → 7/7 PASS** against a
freshly rebuilt cluster (`apnacee-k8s` VM, 48 GB/12 vCPU).

**Two lessons this kit encodes (they cost hours):**
1. A fresh Postgres has **no schema** — the site looks up (`/v1/health` 200, pages render) but every
   DB-backed endpoint 500s until `prisma migrate deploy` runs. Migrate + seed run **inside the api pod**
   (the VM has no node/pnpm; `@apnacity/db`/`@prisma/client` only resolve in the image workspace).
2. After a VM clone / IP change, `kubectl logs/exec` x509-fail because the **kubelet serving cert**
   (`/var/snap/microk8s/current/certs/kubelet.crt`) still has the old IP. `microk8s refresh-certs
   --cert server.crt` only fixes the apiserver cert — you must regenerate `kubelet.crt` (reuse
   `kubelet.key`, current-IP SANs, re-sign with the cluster CA) + restart kubelite. Running pods and
   NodePorts are unaffected, so it's non-urgent.

## Deploy — now self-correcting (updated 2026-11-18)

`deploy-dev.sh` was hardened after a stale-source incident:
- **`REPO_DIR` is resolved from `${BASH_SOURCE[0]}`**, not `$0` — so running the script from any
  CWD (or a background shell that resets CWD) can no longer rsync the wrong/empty source. The
  earlier `$0`-relative form silently shipped stale code; Docker's layer cache then rebuilt the OLD
  app behind a fresh digest, and the bug only showed up as 404s in the live app.
- **Post-rsync guard**: the script now aborts if `/tmp/hyperecom/pnpm-workspace.yaml` is missing on
  the VM (proves the working tree landed before building).
- **Auto `rollout restart`**: step 5 now runs
  `kubectl -n apnacity rollout restart deploy/api deploy/web deploy/seller-portal deploy/admin-portal`
  after `apply`, since `:latest` + `imagePullPolicy: Always` makes `apply` a no-op. No more manual
  restart step. (The `6/6 wait` still blocks ~180s on the deferred `minio` ImagePullBackOff — harmless, `|| true`.)
- **If a rebuild ever ships old code anyway**: the Docker `COPY . .` layer cache was poisoned by a
  prior stale rsync — rebuild with `docker build --no-cache` once to clear it.

## DEV OVERLAY — fast iteration without rebuilding (added 2026-11-18)

For day-to-day coding, skip the full image rebuild. A minimal image
(`localhost:32000/hyperecom-dev:latest`, built from `infrastructure/docker/Dockerfile.dev` — just
Node + pnpm, **no app code**) runs the app in **watch mode** against the repo **bind-mounted** from
the VM's `/tmp/hyperecom` (hostPath). A code edit + `dev-sync.sh` hot-reloads in **seconds** — no
image build, no rollout.

```bash
export KUBECONFIG=~/work/homelab/kubeconfig/apnacee.yaml
# enter dev mode (swaps api + seller-portal to watch pods; same :30400/:30281 Services)
kubectl -n apnacity apply -f infrastructure/kubernetes/apps-dev/api.dev.yaml \
                          -f infrastructure/kubernetes/apps-dev/seller-portal.dev.yaml
# after editing code — push + hot-reload (seconds, NO rebuild):
bash infrastructure/kubernetes/scripts/dev-sync.sh
# after changing dependencies (package.json): also restart so init re-installs:
bash infrastructure/kubernetes/scripts/dev-sync.sh --restart
# return to prod-like baked images:
kubectl -n apnacity apply -f infrastructure/kubernetes/apps/api.yaml \
                          -f infrastructure/kubernetes/apps/seller-portal.yaml
kubectl -n apnacity rollout restart deploy/api deploy/seller-portal
```

Notes: dev pods are `replicas: 1`, `strategy: Recreate`, with relaxed probes (watch/`next dev`
boots slower than a prebuilt dist). `next dev` reads `NEXT_PUBLIC_API_BASE_URL` at **runtime**
(prod image bakes it at build time). **hostPath + watch is DEV-ONLY** (single-node homelab) — never
a production pattern. The one-time `hyperecom-dev` image rebuild is only needed if `Dockerfile.dev`
itself changes.

### Dev-overlay gotchas (hit & fixed 2026-11-18)
- **Polling watch is mandatory.** inotify does NOT fire over the hostPath bind mount, so a plain
  `tsx watch` / `next dev` never sees rsync'd edits. The dev manifests set `CHOKIDAR_USEPOLLING=true`
  (api) and `WATCHPACK_POLLING=true` + `CHOKIDAR_USEPOLLING=true` (seller) — with these, a
  `dev-sync.sh` edit is live in ~2–4s with **no pod restart** (verified).
- **`next dev` memory + probes.** `next dev` OOMKills at 1Gi — the seller dev pod uses `limits.memory: 2Gi`,
  and has **no livenessProbe** (a liveness probe hitting `/` kills it mid-compile in a restart loop).
- **pnpm store on hostPath can get corrupted** by a prior `rsync --delete` over the symlink farm
  (symptom: `next dev` 500 with `Cannot find module '@tailwindcss/node'` — a dangling store symlink).
  One-time fix: clean reinstall into the mounted tree —
  `docker run --rm -v /tmp/hyperecom:/app -w /app localhost:32000/hyperecom-dev:latest sh -lc \
   'corepack enable && rm -rf node_modules apps/*/node_modules packages/*/node_modules && pnpm install --frozen-lockfile && pnpm --filter @apnacity/db generate'`.
  Doing this while api dev pods are running briefly crashes them (shared store) — they self-recover.
- The api HPA (`minReplicas: 2`) overrides the dev manifest's `replicas: 1`, so you'll see ≥2 api dev
  pods; harmless (read-only shared source).




## Deploy gotchas learned 2026-11-16 (MUST avoid next time)

1. **`*.tsbuildinfo` must be excluded from the rsync to the VM** (now in deploy-dev.sh).
   If it travels, `tsc --incremental` on the VM emits NOTHING → no `dist/main.js` →
   api pod `MODULE_NOT_FOUND` crashloop. (The `.dockerignore` only helps if building
   from the repo; the rsync path needed its own exclude.)
2. **Images use `:latest` + `imagePullPolicy: Always`.** `kubectl apply` sees no spec
   change → no rollout. After pushing new images you MUST
   `kubectl -n apnacity rollout restart deploy/api deploy/web deploy/seller-portal deploy/admin-portal`.
3. **Compiled build is stricter than `tsx` for NestJS DI.** Interface-typed or
   defaulted constructor params crash the compiled app (`Nest can't resolve ...`).
   Guard against it with the **boot test** `apps/api/src/app.boot.spec.ts`
   (`Test.createTestingModule(AppModule).compile()`) — run it before every deploy;
   it reproduces DI errors locally in ~1s instead of in a crashlooping pod.
4. Env var names: the cluster secret + `packages/config` use `JWT_ACCESS_SECRET`,
   `REFRESH_SECRET`, `OTP_HASH_PEPPER` (not `JWT_SECRET`/`AUTH_PEPPER`). Media disk
   driver vars added to `config/env-dev.env.example`.
5. **After a build, check the pushed image DIGEST changed.** If a rebuild returns the
   *same* `sha256:` digest as the prior build, the source on the VM did NOT change —
   the rsync silently failed (e.g. wrong `sshpass` path in an ad-hoc command) and you
   built stale source → old UI/behaviour ships. ALWAYS verify a redesign file is on the
   VM (`ssh … 'test -f /tmp/hyperecom/apps/web/src/components/ui.tsx'`) before building,
   and confirm the digest differs after. Use `deploy-dev.sh` (has `set -euo pipefail`)
   rather than hand-rolled rsync/ssh lines.

## Cluster (dev/test — D-016)

| Property | Value |
|---|---|
| Type | MicroK8s **1.31** single node (dev-grade, no HA) |
| Node / VM | `ubuntu-test` @ **192.168.2.107** (Ubuntu 24.04, XCP-ng VM on 192.168.2.170) |
| Capacity | 16 CPU · ~63 GB RAM · ~97 GB disk |
| kubeconfig | `~/work/homelab/kubeconfig/apnacee.yaml` (context `microk8s`, admin) |
| SSH | `sshpass -p <pass> ssh ubuntu@192.168.2.107` — credentials in `~/work/homelab/cred.MD` (Ubuntu Test Machine). **Never commit/echo credential values.** |
| Addons | dns · hostpath-storage · **metrics-server** · **ingress** · **community** · **registry** (20Gi @ :32000) |
| Registry gotcha ⚠️ | k8s manifests must reference images as **`localhost:32000/...`** (microk8s containerd only trusts localhost). The VM's docker daemon trusts `192.168.2.107:32000` (configured by `scripts/fix-docker-registry.sh`) for build+push. |
| Other tenants | namespaces `astrology`, `simlab`, `xlienlabs` (NOT ours — never touch) |
| ⚠️ VPN | SAP VPN blocks 192.168.2.x — cluster ops from the Mac require VPN OFF |
| Backups | Single node, no HA — **nightly `pg_dump` of the apnacity DB is mandatory** (not yet automated — Tracking §7) |

## Deployed in namespace `apnacity` — VERIFIED 2026-11-05

| Component | Kind | Image | LAN access | Status |
|---|---|---|---|---|
| postgres+postgis | StatefulSet (PVC 20Gi) | postgis/postgis:16-3.4 | `192.168.2.107:30432` (credentials stored privately) | ✅ Running · **postgis 3.4 + pg_trgm enabled** |
| redis | Deployment (PVC 2Gi, AOF) | redis:7-alpine | internal `redis.apnacity.svc` | ✅ Running |
| minio | Deployment — **scaled to 0 (DEFERRED)** | — | `:30900` / console `:30901` | ⏸ Docker Hub rate-limited on this IP; not needed until Step 5 (M10 media). Retry later or `docker login`. |
| api ×2 (+HPA) | Deployment | `localhost:32000/hyperecom-api:latest` | `http://192.168.2.107:30400/v1/health` | ✅ **health OK** |
| web ×2 | Deployment | `localhost:32000/hyperecom-web:latest` | `http://192.168.2.107:30280` | ✅ 200 |
| seller-portal | Deployment | `localhost:32000/hyperecom-seller:latest` | `http://192.168.2.107:30281` | ✅ 200 |
| admin-portal | Deployment | `localhost:32000/hyperecom-admin:latest` | `http://192.168.2.107:30282` | ✅ 200 |
| secret | `apnacity-env` | from `config/env-dev.env.example` (incl. `PORT=4000`) | — | ✅ |

## Hard-won gotchas (any future session MUST know)

1. **Images:** build+push on the VM via `scripts/build-images.sh` (rsync repo → VM first).
   Manifests reference `localhost:32000/...`; docker push targets `192.168.2.107:32000/...`.
2. **pnpm 12:** hard-fails dep build-scripts in Docker (`ERR_PNPM_IGNORED_BUILDS`) →
   all Dockerfile installs use `--ignore-scripts`; prisma generate runs explicitly.
3. **`*.tsbuildinfo` must never enter the Docker context** (tsc incremental then skips
   emit silently!) — excluded in `.dockerignore` + `.gitignore`.
4. **API container port:** driven by `PORT` env (4000), never by `API_BASE_URL`
   (external URL carries the NodePort 30400).
5. **Dockerfile build context = repo root** and must COPY `tsconfig.base.json`.
6. **NodePorts:** ours = 30280/30281/30282/30400/30432/30900-1. Ports 30080/30081
   and 30300/30850 belong to other tenants — always check before allocating.
7. **CORS is mandatory on the API.** Browser apps (web :30280, seller :30281, admin :30282)
   are different origins from the API (:30400), so `apps/api/src/main.ts` MUST call
   `app.enableCors()` with an allowlist (env `CORS_ORIGINS`, comma-separated — NOT `*`, since
   requests carry bearer tokens). Without it, every client fetch fails with **"Failed to fetch"**
   in the browser while server-side curl still works (curl bypasses CORS — so this bug hides from
   curl-only checks). If you add a new frontend origin/NodePort, add it to `CORS_ORIGINS`.

## Demo / test accounts (dev only — seeded, not for prod)

Seeded idempotently by `infrastructure/seed-demo-accounts.ts` (the scrypt password hash MUST use
the live `OTP_HASH_PEPPER` — run with that env injected from the `apnacity-env` secret). Re-running
refreshes the password. Password for both: `<retrieve privately from homelab/hypercom-cred>`.

| Account | Login page | Email | Role / state |
|---|---|---|---|
| Customer | http://192.168.2.107:30280/login (Email) | `demo_customer@apnacity.dev` | CUSTOMER |
| Seller | http://192.168.2.107:30281/login (Email/Sign In) | `demo_seller@apnacity.dev` | CUSTOMER + SELLER_OWNER · seller APPROVED · shop `demo-store` ACTIVE in Bijnor |

Both verified live (login 200, CORS allow-origin echoed). Seller portal also supports phone-OTP
(code read from `kubectl -n apnacity logs deploy/api | grep OTP`).

## Day-2 operations (exact commands)

```bash
export KUBECONFIG=~/work/homelab/kubeconfig/apnacee.yaml

# full redeploy (rsync → build on VM → push → apply → verify)
bash infrastructure/kubernetes/scripts/deploy-dev.sh

# quick app restart after an image rebuild
kubectl -n apnacity rollout restart deploy/api deploy/web deploy/seller-portal deploy/admin-portal

# logs / status
kubectl -n apnacity get pods && kubectl -n apnacity logs deploy/api --tail=100

# run prisma migrations from the Mac against the cluster DB (Step 2+)
DATABASE_URL=postgresql://<user>:<password>@192.168.2.107:30432/apnacity pnpm --filter @apnacity/db migrate:dev

# verify gate (LAN)
curl http://192.168.2.107:30400/v1/health    # {"status":"ok",...}
curl -o /dev/null -w '%{http_code}\n' http://192.168.2.107:30280   # 200
```

## Media storage (M10) — driver toggle

Media (product images, logos, KYC docs, PoD) is backed by a **pluggable storage
driver** selected by `MEDIA_STORAGE_DRIVER` (see `packages/config` + `.env.example`
"MEDIA / STORAGE" block). **No S3 or MinIO is required for dev.**

| Driver | When | Needs |
|---|---|---|
| `disk` (default) | dev + cluster now | `MEDIA_DISK_ROOT` (point at a **mounted PVC** in the cluster so files persist), `MEDIA_PUBLIC_BASE_URL`, `MEDIA_SIGN_SECRET` |
| `s3` | staging/prod | `S3_ENDPOINT`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_BUCKET_PUBLIC`, `S3_BUCKET_PRIVATE`, `S3_FORCE_PATH_STYLE`, `CDN_BASE_URL` — app refuses to boot if any missing |

**MinIO status:** the `minio` Deployment is scaled to **0** — `minio/minio:latest`
is unpullable on this node (Docker Hub rate-limit → `ErrImagePull`, pull returns HTML).
Dev is **unblocked** via the disk driver. To enable S3 later, EITHER:
- mirror a MinIO image into the local registry (`localhost:32000`, see Images gotcha) or `docker login` on the VM, scale minio to 1, then set `MEDIA_STORAGE_DRIVER=s3` + the S3_* values pointing at `minio.apnacity.svc:9000`; OR
- use **Cloudflare R2** (no cluster image needed): `S3_ENDPOINT=https://<acct>.r2.cloudflarestorage.com`, `S3_REGION=auto`, `S3_FORCE_PATH_STYLE=true`.

**Prod DB role:** the API must connect as a **non-superuser** Postgres role — `apnacity`
is a SUPERUSER and bypasses RLS (tenant isolation won't apply). Create a dedicated
app role (verified working as `app_rls`) before real tenant data.

## Exposure

**Dev = LAN-only** (owner decision: **no Cloudflare tunnel initially** — test from the
home network via the NodePort URLs above). Ingress addon installed but unused.
Production later: `*.apnacity.com` wildcard → ingress + cert-manager, or CF Tunnel.

## Security notes

Dev credentials are weak/DEV-ONLY (postgres/minio/VM) — fine on the LAN, **never
expose beyond it**; rotate before internet exposure. GitHub PAT (old planning
folder `gitrepo/info.md`) needs rotation. Kubeconfig = cluster-admin: treat as secret.

---

## ApnaCee public tunnel — apnacee.rudicooli.com

Public access via a dedicated Cloudflare tunnel (cloudflared in-cluster, same pattern
as xlienlabs). Points `apnacee.rudicooli.com` -> customer web (`web` svc :80 -> :30280).

**One-time (Cloudflare dashboard, manual):** Zero Trust -> Networks -> Tunnels ->
create tunnel `apnacee`; public hostname `apnacee.rudicooli.com` ->
`http://web.apnacity.svc.cluster.local:80`; paste token into
`/Users/D073341/work/cline/cloudflare/apnacee-tunnel-token`.

**Deploy the connector:** `bash infrastructure/kubernetes/scripts/deploy-tunnel.sh`
(VPN off). Manifest: `infrastructure/kubernetes/tunnel/apnacee-tunnel.yaml`
(Deployment `apnacee-tunnel`, Secret `apnacee-tunnel-token`, ns `apnacity`).

**Verify:** `kubectl -n apnacity logs deploy/apnacee-tunnel` shows "Registered tunnel
connection"; then `https://apnacee.rudicooli.com` serves the storefront.

To serve the seller portal instead, change the tunnel's public-hostname service to
`seller-portal.apnacity.svc.cluster.local:80`.

> **LIVE (2026-11-29):** `apnacee-tunnel` connector deployed in ns apnacity;
> `https://apnacee.rudicooli.com` serves the customer web (HTTP 200, "ApnaCee").
> Tunnel + DNS created via Cloudflare API (token `cline/cloudflare/api-token`).
> Connector token: `cline/cloudflare/apnacee-tunnel-token`. Note: `/sell` lives on
> the seller portal (:30281), not reachable via this hostname — add a second public
> hostname -> seller-portal.apnacity.svc.cluster.local:80 if the seller landing
> should be public.
