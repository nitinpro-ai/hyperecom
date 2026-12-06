# Proposal

## Why

The product's public brand name is changing from **ApnaCity** to **ApnaCee**. The
concept, architecture, and all internal identifiers stay the same; only the
user-visible brand name must update so sellers and customers see the correct name.

## What Changes

- Replace the visible brand name **"ApnaCity" → "ApnaCee"** everywhere it is shown to
  users: page titles, headers/logos, taglines, marketing copy, and "Sell on ApnaCity"
  style phrases — across the customer web, seller portal, admin portal, and shared UI.
- Update the brand name inside both English and Hindi display copy (e.g.
  "ApnaCity पर बेचें" → "ApnaCee पर बेचें"). The slogan "अपनी दुकान, ऑनलाइन" is
  unchanged (it is a tagline, not the brand name).
- Update user-facing documentation prose where it names the product brand.

Explicitly **NOT changed** (internal identifiers — invisible to users):
- `@apnacity/*` package names and all workspace imports.
- Kubernetes namespace `apnacity`, database name/user `apnacity`, connection strings.
- Email domains and demo logins (`@apnacity.dev`, `@apnacity.com`).
- Image registry paths, hostnames, env var names.

## Capabilities

<!-- No capability's behavior changes — this is a display-string rebrand only.
     skip_specs is set in .openspec.yaml. -->

## Impact

- **Visible UI strings only:** `apps/web`, `apps/seller-portal`, `apps/admin-portal`,
  `packages/ui` (~48 display references).
- **Docs:** user-facing brand mentions in `docs/` prose (headings/narrative), plus the
  seller landing `strings.ts` (en + hi).
- **No API, DB, package, namespace, or deployment-identifier changes.**
- **No breaking changes** — identifiers untouched, so imports/namespace/DB all keep working.
- Redeploy the three portals so the new brand text is served.
