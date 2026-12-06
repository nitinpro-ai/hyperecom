# ApnaCee live access and deployment status

## Canonical addresses

- Marketplace: https://apnacee.rudicooli.com
- Enhanced seller registration: https://apnacee.rudicooli.com/seller/register
- Seller sign-in: https://apnacee.rudicooli.com/seller/login
- Admin console: https://admin.rudicooli.com
- Example shop: https://demo-store.rudicooli.com
- API health: https://apnacee.rudicooli.com/v1/health

Cluster: `192.168.2.107`, namespace `apnacity`; kubeconfig:
`/Users/D073341/work/homelab/kubeconfig/apnacee.yaml`.

## Routing correction

The marketplace hostname intentionally has multiple tunnel rules with distinct
path expressions. These are NOT duplicates: `/seller` routes to seller-portal,
`/v1` routes to API, and other paths route to web. Keep their ordering.
Removing the seller path rules breaks the marketplace's seller links.

Shops use `{slug}.rudicooli.com`, matching the existing middleware and
Cloudflare Universal SSL coverage. DNS existence alone does not establish
TLS coverage for `{slug}.apnacee.rudicooli.com`. No paid certificate change
has been made. Keep marketplace URLs separate from the shop root domain.

## Verification and limitations

The four application deployments completed their second rollout. Public
marketplace, seller registration, example shop and admin health proxy returned
HTTP 200. Example shop content includes `Demo Store` and its correct URL.

Final API/admin patch successfully rolled out on 2026-12-06. It enforces
controller-level role metadata and persists the admin login session. Live
authenticated checks: admin overview HTTP 200; customer access to the same
admin endpoint HTTP 403. Marketplace, seller registration, admin page and
example shop all returned HTTP 200 after rollout. Guard regression suite:
7 tests passed. API, admin, seller and web TypeScript checks passed;
`git diff --check` passed. Browser interaction testing was not performed.

MinIO remains unavailable; the configured disk media driver does not require it.
This is a development environment, not a production security certification.
Demo credentials must be rotated before relying on public admin access.

Admin access details: [access guide](ACCESS_AND_CREDENTIALS.md).
Full project map: [documentation index](INDEX.md).
