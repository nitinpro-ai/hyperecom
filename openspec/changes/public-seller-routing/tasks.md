# Tasks

## 1. Tunnel + DNS: one path-routed host + wildcard shop subdomains

- [x] 1.1 Set tunnel ingress for `apnacee.rudicooli.com` with path rules: `/api/*` → api, `/seller/*` and `/sell` → seller-portal, `/` (catch-all on this host) → web; verify each path returns the right app.
- [x] 1.2 Add wildcard tunnel ingress + proxied wildcard CNAME `*.apnacee.rudicooli.com` → web; verify an arbitrary `<x>.apnacee.rudicooli.com` resolves and reaches web.
- [x] 1.3 Remove the now-unneeded `seller.`/`api.` subdomain ingress + DNS created earlier (corrected model is path-based); verify they no longer route.

## 2. Seller portal under /seller (basePath)

- [x] 2.1 Set `basePath: "/seller"` in `apps/seller-portal/next.config.mjs`; verify portal routes/assets resolve under `/seller` (no asset 404).
- [x] 2.2 Add a rewrite so `/sell` serves the seller landing (portal landing route); verify `/sell` renders the landing page.
- [x] 2.3 Fix internal seller-portal links to account for basePath (login/register/dashboard nav); verify intra-portal navigation stays under `/seller`.

## 3. Shop subdomains → storefront (web Host→slug)

- [x] 3.1 Add web middleware that maps the request `Host` (`<slug>.apnacee.rudicooli.com`) to the shop slug and renders `shop/[slug]`, excluding reserved labels (`www`, `api`, `admin`, apex); verify a known slug renders via its subdomain and a reserved label does not.
- [x] 3.2 Make storefront links in the app point to `https://<slug>.apnacee.rudicooli.com`; verify no port/LAN in storefront links.

## 4. Remove hardcoded ports; same-origin API

- [x] 4.1 Point browser API base at same-origin `/api` (relative) for both apps; keep server-to-server in-cluster override; verify no `:30400`/`192.168` in client bundle.
- [x] 4.2 Make cross-app links relative/public (`/sell`, `/seller/login`); verify "Sell on ApnaCee" and seller↔web links contain no port/LAN.
- [x] 4.3 Set `CORS_ORIGINS` to the main domain + shop-subdomain pattern; verify no wildcard-origin with credentials.

## 5. Build + deploy + verify (off-LAN)

- [x] 5.1 `pnpm -w typecheck` 0 errors and all app builds succeed.
- [ ] 5.2 Deploy via `deploy-dev.sh`; verify through the Cloudflare edge: `/` (web), `/sell` + `/seller/login` (portal), `/api/v1/health` all HTTP 200.
- [ ] 5.3 Verify a shop subdomain renders: `<known-slug>.apnacee.rudicooli.com` → 200 storefront.
- [ ] 5.4 Verify no port/LAN address anywhere in served HTML of `/`, `/sell`, `/seller/login`.

## 6. Documentation sync

- [ ] 6.1 Update `docs/SELLER-REDESIGN.md`, `docs/TRACKING.md`, `docs/AI_PROGRESS.md`, `infrastructure/CLUSTER.md` with the one-domain path model + shop-subdomain architecture; verify entries present.

## Workflow follow-up

- Run `openspec validate public-seller-routing` before apply.
- Archive after deploy + off-LAN verification.
