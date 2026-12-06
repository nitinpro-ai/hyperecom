# Deployment handoff — ApnaCee

## Source of truth versus running release

GitHub `main` is the canonical source after the approved merge. Deployment state
must be verified separately. Current homelab images use mutable `latest` tags;
no immutable main-commit-to-image mapping has been established. Do not claim a
merge automatically deployed all changes. The product/gallery/admin build was
started separately; complete rollout/browser checks before marking it finished.
Credential-publication changes (private seed/deploy inputs and removed demo login)
were not applied automatically to the running cluster.

## Environment and routing

- MicroK8s node: `192.168.2.107`; namespace: `apnacity`.
- Operator kubeconfig: `/Users/D073341/work/homelab/kubeconfig/apnacee.yaml`.
- Private files: `/Users/D073341/work/homelab/hypercom-cred`.
- Marketplace: https://apnacee.rudicooli.com
- Seller registration/login: marketplace `/seller/register`, `/seller/login`.
- Admin: https://admin.rudicooli.com
- Shop hosts: `{slug}.rudicooli.com`, not nested under the marketplace hostname.
- API health: marketplace `/v1/health`.

Preserve Cloudflare path rules: `/seller` to seller-portal, `/v1` to API, then
marketplace root to web. Distinct rules with the same hostname are intentional.
Reserved admin/seller/API hosts precede the shop wildcard. Do not change unrelated
homelab services or assume DNS records imply nested wildcard certificate coverage.

## Required private inputs

- Private app environment file supplied with `ENV_FILE` for `deploy-dev.sh`.
- `apnacity-env` needs `POSTGRES_PASSWORD` and `MINIO_ROOT_PASSWORD` for data manifests.
  Existing database password is not changed merely by editing Kubernetes env.
- Seed requires private `DEMO_PASSWORD` (minimum 12 characters) and matching
  `OTP_HASH_PEPPER`; seed can reset accounts, so do not run casually.
- Jenkins needs secret-text credential `hyperecom-database-url`.
- SSH/Cloudflare credentials must be read privately; never echo or commit them.

## Safe procedure

1. Clone/update main in a clean workspace; review release diff and private config.
2. Back up database/media and preserve the existing Kubernetes Secret privately.
3. Validate private environment keys before applying data manifests or restarting.
4. Run typechecks, focused tests and builds. Integration tests require explicit DB
   authorization. Do not substitute placeholder connection URLs for real inputs.
5. Review `infrastructure/kubernetes/scripts/deploy-dev.sh` before running with
   private `ENV_FILE`; it applies data manifests and updates the environment Secret.
   For app-only updates, build/push and roll out app deployments without data/secret changes.
6. Build on the VM using repository-root Docker context. Push to
   `192.168.2.107:32000`; runtime references use `localhost:32000`.
7. Verify API/web/seller/admin rollout status and actual image digests. Prefer
   immutable commit-tagged images for future releases; this is not yet automated.
8. Check health, seller registration, marketplace and shop image URLs; browser-test
   thumbnail/next/previous selection, admin sign-in/reload, and authorized actions.
9. Use throwaway fixtures to test store deletion (soft closure preserving history),
   suspension/rejection/approval and forbidden customer access. Never delete real
   seller stores just to test a release.
10. Record deployed commit/digests, checks, failures and rollback in LIVE-STATUS.

## Rollback and limitations

Retain last-known-good image digests and private config before rollout. A
`rollout undo` using the same mutable `latest` tag may not recover old code;
use retained immutable images. No destructive schema migration is required by
these gallery/admin changes. MinIO remains unavailable; active disk media mode
must retain its persistent storage. Production hardening remains in HANDOFF.
