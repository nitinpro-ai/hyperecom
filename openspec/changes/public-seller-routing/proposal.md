# Proposal

## Why

The live site exposes only the customer web app, and cross-app links fall back to
hardcoded LAN ports — so on a phone the seller journey breaks. The day-one product
requirement is: the **whole app on one domain** (`apnacee.rudicooli.com`, navigated by
path — `/sell`, `/seller/register`, `/seller/login`, …) **and** every seller gets
**their own storefront subdomain** (`<shop>.apnacee.rudicooli.com`). A live app must
never show ports or LAN IPs to users.

## What Changes

- Serve the entire app under **one domain, path-routed**: `/` → customer web,
  `/sell` + `/seller/*` → seller portal (Next `basePath: /seller`), `/api/*` → API.
- Serve each seller storefront on a **wildcard shop subdomain**
  `*.apnacee.rudicooli.com` → customer web, which resolves the subdomain label to a
  shop slug and renders `shop/[slug]`. Reserved labels (`www`, `api`, `admin`) excluded.
- Remove all hardcoded LAN/port URLs; in-app nav uses relative paths; storefront links
  use the shop subdomain.
- Keep the API reachable same-origin at `/api`; allow-list shop subdomains in CORS.

Out of scope: registration/email (Change 2), dashboard (3), inventory (4).

## Capabilities

### New Capabilities
- `public-access-routing`: How the marketplace is reached publicly — one path-routed
  domain for the app, per-shop storefront subdomains, same-origin API, and clean
  no-port links.

### Modified Capabilities
<!-- None. -->

## Impact

- **Tunnel/DNS:** one host `apnacee.rudicooli.com` with path ingress + wildcard
  `*.apnacee.rudicooli.com` → web; wildcard proxied CNAME (Cloudflare API).
- **Seller portal:** `next.config.mjs` `basePath: "/seller"`; internal links; Dockerfile.
- **Web:** Host→slug middleware/rewrite for shop subdomains; `shop/[slug]` reuse.
- **Links/env:** remove `:3028x`/`192.168` defaults; relative paths; storefront → subdomain.
- **API:** same-origin `/api` ingress; `CORS_ORIGINS` allow-lists shop subdomains.
- No DB or business-logic changes. No breaking changes to existing shop pages.
