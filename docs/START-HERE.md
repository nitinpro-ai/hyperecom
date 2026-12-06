# START HERE — Hypercom / ApnaCee

Last reconciled: **2026-12-06**. This is a deployed development environment,
not a production readiness certificate.

## Read in order
1. [HANDOFF.md](HANDOFF.md): implementation, known gaps, safe continuation.
2. [LIVE-STATUS.md](LIVE-STATUS.md): dated deployment checks and canonical URLs.
3. [ACCESS_AND_CREDENTIALS.md](ACCESS_AND_CREDENTIALS.md): access and demo accounts.
4. [INDEX.md](INDEX.md): full document map.
5. Relevant source/tests and [SELLER-REDESIGN.md](SELLER-REDESIGN.md).

## Environment
- Repository `/Users/D073341/work/hyperecom`; preserve the extensive dirty tree.
  No reviewed release commit/push was established in this session.
- Marketplace https://apnacee.rudicooli.com
- Seller https://apnacee.rudicooli.com/seller/register and `/seller/login`
- Admin https://admin.rudicooli.com
- Shops `{slug}.rudicooli.com`, e.g. https://demo-store.rudicooli.com
- Cluster `192.168.2.107`, namespace `apnacity`; kubeconfig
  `/Users/D073341/work/homelab/kubeconfig/apnacee.yaml`.
- MinIO unavailable; disk media driver does not depend on it.

## Avoid routing regressions
Keep marketplace `/seller` and `/v1` path rules before root catch-all. Repeated
hostnames with distinct paths are intentional. Marketplace origin and shop root
are different. Do not switch domains or paid SSL configuration without verifying
DNS, TLS and host routing. Never replace live secrets from an example blindly.

## Continue from evidence, not old milestones
See HANDOFF for unfinished work. Build guides, older TRACKING/AI_PROGRESS entries
and OpenSpec proposals describe history or intended behavior, not proof that every
module, email verification, mobile app, checkout or security guarantee is complete.
Update dated checks and remaining work after changes; do not mark skipped tests passed.
