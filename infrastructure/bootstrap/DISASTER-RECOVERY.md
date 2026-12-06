# ApnaCee — Disaster Recovery & Bootstrap

> **Current reconciliation (2026-12-06):** read [HANDOFF](../../docs/HANDOFF.md) and [LIVE-STATUS](../../docs/LIVE-STATUS.md) first. Older status tables, test counts, optional-shop flows, domains and scaffold instructions below are historical/planned, not current deployment instructions.

**Goal:** rebuild ApnaCee from scratch — from a bare Ubuntu host to the live site at
`https://apnacee.rudicooli.com` — on **any** Kubernetes cluster, with one command.

> If the homelab VM, the cluster, or the XCP-ng host is lost, this kit brings everything
> back. Source code + manifests are in git; this kit automates the rebuild around them.

---

## TL;DR — one command

```bash
cd infrastructure/bootstrap
cp env.bootstrap.example env.bootstrap      # edit TARGET_HOST, DOMAIN, REGISTRY
./bootstrap.sh                               # bare Ubuntu → live site
```

Prerequisites on the **control machine** (your Mac): `kubectl`, `sshpass`, `ssh`, `rsync`, `curl`.
Prerequisites on the **target**: a fresh Ubuntu 22.04/24.04 host with internet + snapd, reachable
over SSH. SAP VPN must be OFF for `192.168.2.x`.

Credentials are read at run time (never hardcoded):
- SSH / root password → `/Users/D073341/work/homelab/cred.MD` (Ubuntu Test Machine section)
- Cloudflare tunnel token → `/Users/D073341/work/cline/cloudflare/apnacee-tunnel-token`
- Cloudflare API token → `/Users/D073341/work/cline/cloudflare/api-token`

---

## What gets built (phases)

| Phase | Script | Does |
|-------|--------|------|
| **1 provision** | `00-provision-ubuntu.sh` | bare Ubuntu → K8s node: NOPASSWD sudo, snapd, **MicroK8s**, addons (dns, hostpath-storage, registry, ingress, metrics-server, helm3), Docker + insecure-registry, kernel tuning (anti-OOM), journald cap, fetch kubeconfig |
| **2 app** | `10-bootstrap-app.sh` | namespace → `apnacity-env` secret → postgres/redis/minio → build+push 4 images (`DOCKER_BUILDKIT=0`) → apply apps → `prisma migrate deploy` → health wait |
| **seed** | `30-seed.sh` | geography + demo accounts (pepper from live secret) + rich catalogue — or restore a `pg_dump` |
| **3 tunnel** | `20-deploy-tunnel.sh` | cloudflared connector in-cluster + Cloudflare API ingress (clean array) + proxied DNS CNAMEs → `apnacee.rudicooli.com` |
| **verify** | `40-verify.sh` | full PASS/FAIL acceptance: NodePorts, rewrites() proxy, public URL, seeded data |

Run selectively: `./bootstrap.sh --from app` · `./bootstrap.sh --only verify` · `./bootstrap.sh --skip-tunnel`.

---

## Portability (any cluster)

`env.bootstrap` controls the target:
- **Another MicroK8s node** → default (`REGISTRY=<host>:32000`, `IMAGE_IMPORT=none`).
- **A real/remote registry** → `REGISTRY=registry.example.com/apnacee`.
- **kind / k3s laptop recovery** → `IMAGE_IMPORT=kind` or `k3s` (images imported directly, no registry).

The app manifests (`../kubernetes/apps/`, `../kubernetes/data/`) are the single source of truth;
this kit only orchestrates them.

---

## Hard-won gotchas baked in (do not "fix")

- **`DOCKER_BUILDKIT=0`** when building for the MicroK8s registry — BuildKit emits OCI manifests
  that containerd rejects on pull (`MANIFEST_UNKNOWN`). Schema v2 is mandatory.
- **`PORT=3000` override** on web/seller/admin — the `apnacity-env` secret carries `PORT=4000`
  (the API's port); without the override Next.js binds 4000 and the liveness probe on 3000 kills it.
- **`envFrom: apnacity-env`** on every app that makes server-side API calls, or it falls back to
  `localhost:4000`, the fetch fails silently, and pages render demo data.
- **`rewrites()` proxy** in each Next.js `next.config.mjs` forwards `/v1/*` to `API_BASE_URL`
  (`NEXT_PUBLIC_*` cannot be injected at runtime in standalone builds). Verify:
  `curl http://<host>:30281/seller/v1/health` returns JSON, not HTML.
- **NestJS globalPrefix is `v1`** → tunnel ingress path must be `/v1/`, never `/api/`.
- **Cloudflare Universal SSL** covers `*.rudicooli.com` (one level) but NOT
  `*.apnacee.rudicooli.com`. Shop subdomains use `<slug>.rudicooli.com`.
- **Never `microk8s stop/start` or restart kube-proxy/containerd/calico** as a troubleshooting
  step — it wipes NodePort iptables. The kit never does this.
- **Kubelet cert is bound to the node IP.** After a clone or IP change, `kubectl logs/exec` fail with
  x509 `valid for <OLD_IP>` (running pods + NodePorts are unaffected). `microk8s refresh-certs --cert
  server.crt` only regenerates the APISERVER cert — it does NOT fix the kubelet serving cert at
  `/var/snap/microk8s/current/certs/kubelet.crt`. Regenerate that cert (reuse `kubelet.key`, SANs =
  current IPs, re-sign with the cluster CA), restart `snap.microk8s.daemon-kubelite`, re-fetch kubeconfig.
  (Section 1 on a truly fresh node avoids this.)

---

## Migrate & seed step note (important — learned the hard way)

A fresh Postgres has **no schema** — `deploy-dev.sh` builds and deploys but does
**not** run migrations, so every DB-backed endpoint returns HTTP 500 until you migrate.
The VM has no node/pnpm, and `@apnacity/db` / `@prisma/client` only resolve from inside
the image's workspace, so the kit runs **migrate and seed INSIDE the api pod**:

- **Migrate:** the api image bundles node, the Prisma CLI (in the pnpm store), the schema,
  and all migration SQL, and already has `DATABASE_URL` in its env. Section 2 runs:
  `kubectl -n apnacity exec deploy/api -- node <prisma>/build/index.js migrate deploy --schema=/app/packages/db/prisma/schema.prisma`.
- **Seed:** `prisma/seed.ts` (geography) is in the image under `packages/db`. The demo-account
  and rich-catalogue seeders live in the repo's `infrastructure/` (NOT baked into the image),
  so `30-seed.sh` `kubectl cp`s them into the pod — demo into `/app/apps/api/` (so `@apnacity/db`
  and the `./src/auth/auth.crypto` import resolve) and rich into `/app/packages/db/` (so
  `@prisma/client` resolves) — rewriting the crypto import path for the in-pod layout.

---

## Recovering real data instead of re-seeding

Set in `env.bootstrap`:
```
SEED_MODE=restore
PG_RESTORE_FILE=/path/to/apnacity-YYYYMMDD.sql
```
To take a backup first (from any host that can reach postgres):
```
docker run --rm -e PGPASSWORD=<pw> postgres:16 \
  pg_dump -h <postgres-pod-ip> -U apnacity -d apnacity > apnacity-$(date +%Y%m%d).sql
```

---

## Full-loss rebuild order (homelab from zero)

1. XCP-ng host up → create/boot an Ubuntu 24.04 VM (32–48 GB RAM, 8–12 vCPU, ≥80 GB disk).
2. Note its IP; set `TARGET_HOST` in `env.bootstrap`.
3. `./bootstrap.sh` — runs all phases.
4. If DNS/tunnel pre-exists, the site is live at `https://apnacee.rudicooli.com` within minutes of
   the tunnel phase; otherwise create the `apnacee` tunnel in Cloudflare Zero Trust first and drop
   its token into the token file.

Only Postgres data + media uploads need a disk backup to recover **real** data; everything else is
code + this kit.
