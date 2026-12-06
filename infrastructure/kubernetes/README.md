# ApnaCee Kubernetes — current operations entry point

Last reconciled: **2026-12-06**. Existing deployment, not a scaffold.
Read [HANDOFF](../../docs/HANDOFF.md), [LIVE-STATUS](../../docs/LIVE-STATUS.md)
and [cluster runbook](../CLUSTER.md) first.

- MicroK8s 1.31, `ubuntu`, `192.168.2.107`, namespace `apnacity`.
- Kubeconfig `/Users/D073341/work/homelab/kubeconfig/apnacee.yaml`.
- Runtime image registry `localhost:32000`; build/push `192.168.2.107:32000`.
- LAN: web `:30280`, seller `:30281/seller/`, admin `:30282`, API `:30400`, DB `:30432`.
- Public: marketplace `apnacee.rudicooli.com`; `/seller` -> seller, `/v1` -> API,
  remaining paths -> web. Reserved `admin/seller/api.rudicooli.com` hosts precede
  `*.rudicooli.com` shop wildcard. Never remove distinct path rules as duplicates.
- Disk media driver is configured. MinIO is unavailable, not the current media path.

## Deploy safely
`scripts/deploy-dev.sh` rsyncs/builds/pushes/applies/restarts, **but replaces the
environment Secret from a template and tolerates some failures**. Review first;
do not overwrite live settings or interpret a success banner as full verification.
`scripts/build-images.sh` builds on the VM. `apps/`, `data/`, `apps-dev/`, `tunnel/`
contain app/data/watch/connector manifests respectively.

[Bootstrap recovery](../bootstrap/DISASTER-RECOVERY.md) is for recovery, not routine
doc changes. Its tunnel configuration replaces the whole remote ingress array;
review live DNS/reserved hosts/path rules before execution. No unrelated namespace
or DNS configuration may be changed to repair ApnaCee.

Verify rollout, API permissions and public seller/shop pages after deploy. Browser
acceptance and persistence checks are separate from HTTP 200. Credentials stay in
homelab files/Kubernetes; never print them or commit them.
