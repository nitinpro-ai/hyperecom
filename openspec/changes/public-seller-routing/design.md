# Design — Public Routing Architecture for the ApnaCee Marketplace

## Context

See `proposal.md` (Why). ApnaCee is a multi-app marketplace (customer web, seller
portal, admin, API) in one MicroK8s namespace, reached publicly through one Cloudflare
tunnel. The product requirement from day one has two parts:

1. **One main URL, path-based** — the whole app lives under `apnacee.rudicooli.com`:
   `/` (main), `/sell` (seller landing), `/seller/register`, `/seller/login`,
   `/seller/...` (dashboard). No separate portal URL for the user to learn.
2. **Per-shop storefront on a subdomain** — every seller gets their own public shop at
   `<shopslug>.apnacee.rudicooli.com` (e.g. `bagga-store.apnacee.rudicooli.com`),
   auto-created on registration.

Ground truth from code: front-ends are Next.js `output: "standalone"`; the seller
portal has no `basePath`; browser code calls the API via `NEXT_PUBLIC_API_BASE_URL`;
CORS is origin-driven via `CORS_ORIGINS`. The public shop template already exists at
`apps/web/src/app/shop/[slug]/page.tsx`.

## Goals / Non-Goals

**Goals:**
- Single public domain for the whole app; users navigate by path, never by port.
- Seller journey (landing/register/login/dashboard) served under `/seller` + `/sell`.
- Every seller's storefront reachable at `<slug>.apnacee.rudicooli.com`.
- No port/LAN address ever exposed to a user.

**Non-Goals:**
- Registration/email logic (Change 2), dashboard redesign (3), inventory (4).
- Collapsing the apps into one deployable.

## Decisions

### D1 — App is PATH-routed under one host (not a portal subdomain)
One public host `apnacee.rudicooli.com` serves everything, routed by path at the tunnel:
```
  apnacee.rudicooli.com/            -> web            (customer marketplace / main)
  apnacee.rudicooli.com/sell        -> seller-portal  (seller landing)
  apnacee.rudicooli.com/seller/*    -> seller-portal  (register, login, dashboard)
  apnacee.rudicooli.com/api/*       -> api
```
- The seller portal is served under the `/seller` path prefix; Next.js `basePath:
  "/seller"` makes its routes and static assets resolve correctly under that prefix.
  `/sell` (the marketing landing) is a rewrite to the portal's landing route.
- *Why:* the product wants ONE URL the user learns. Path-routing delivers that.
  (Earlier I proposed a `seller.` subdomain for ease — that is the wrong product shape;
  corrected here.)

### D2 — Per-shop storefront on a WILDCARD subdomain
`*.apnacee.rudicooli.com` routes to the customer web app's shop renderer, which resolves
the leftmost label as the shop slug and serves `shop/[slug]`.
```
  bagga-store.apnacee.rudicooli.com -> web, renders shop slug "bagga-store"
```
- Reserved labels (`www`, `api`, `admin`) are NOT treated as shops — explicit ingress
  rules take precedence over the wildcard.
- Web app maps incoming `Host` header → slug (middleware/rewrite) so a wildcard host
  renders the right storefront without a path.
- *Why:* day-one requirement — each seller's own branded address. Reuses the existing
  `shop/[slug]` surface; the subdomain is just another way in.

### D3 — DNS/TLS: explicit app host + wildcard shop host
- `apnacee.rudicooli.com` — proxied CNAME to the tunnel (app).
- `*.apnacee.rudicooli.com` — proxied wildcard CNAME to the tunnel (shops).
- Cloudflare terminates TLS; the universal edge cert covers one wildcard level
  (`*.apnacee.rudicooli.com`), so single-label shop subdomains are covered.
- Tunnel ingress: specific hostnames (`apnacee...`, reserved) first, wildcard last.

### D4 — API reachable in-app via same-origin path, not a separate host
Browser calls go to `apnacee.rudicooli.com/api/*` (same origin as the app), removing
the cross-origin CORS problem for the main app entirely. The API keeps `CORS_ORIGINS`
for any genuinely cross-origin caller (e.g. a shop subdomain calling the API).
- *Why:* same-origin `/api` is simpler and avoids a separate `api.` host; shop
  subdomains that call the API are the only cross-origin case and are allow-listed
  (`https://*.apnacee.rudicooli.com` handled explicitly in CORS).

### D5 — Clean URLs from env; relative in-app nav
No hardcoded ports. Cross-app/storefront URLs come from env with public defaults;
in-app navigation uses relative paths so it is host-agnostic.

## Architecture (target)

```
                  Cloudflare (TLS, DNS, proxy, one tunnel)
      apnacee.rudicooli.com            *.apnacee.rudicooli.com
             |  path routing                 | (Host = shop slug)
    /  /sell /seller/*  /api/*               |
    |     |      |         |                 |
    v     v      v         v                 v
  web  seller seller     api               web (shop/[slug] by Host)
```

## Risks / Trade-offs

- [Next basePath on the seller portal] → all portal routes/assets move under `/seller`;
  must update internal links + the Dockerfile/build and the tunnel rewrite for `/sell`.
  Verify assets load (no 404) under `/seller` as a gate.
- [Wildcard cert depth] → Cloudflare universal cert covers `*.apnacee.rudicooli.com`
  (one label). Multi-label shop hosts would need advanced cert — out of scope; slugs
  are single-label.
- [Host→slug mapping in web] → needs middleware; a bad map could 404 a valid shop.
  Verify a known slug renders via its subdomain.
- [Reserved labels] → `www/api/admin` must never be treated as shop slugs; enforce a
  reserved-list in the Host→slug resolver and explicit ingress ordering.

## Migration Plan

1. Tunnel ingress: `apnacee.rudicooli.com` path rules (`/sell`, `/seller/*`, `/api/*`,
   `/`) + wildcard `*.apnacee.rudicooli.com` → web; DNS wildcard CNAME.
2. Seller portal `basePath: /seller`; fix links; web Host→slug middleware.
3. Rebuild + deploy; verify paths + a shop subdomain off-LAN.
4. Rollback: revert ingress to the single web route + remove wildcard; web stays up.

## Open Questions

- None blocking. Shop-subdomain → slug reserved-list contents can be refined in tasks.
