# Proposal

## Why

After registering, a seller lands on today's dashboard (`/` in the seller portal),
which shows orders and listings but is not designed as the daily cockpit a local
shopkeeper lives in. Amazon Seller Central is powerful but dense and desktop-first;
our opportunity is a redesigned admin hub that is mobile-first, vernacular, and
guides a non-technical shopkeeper through their day. This is the third small part of
the seller redesign — the "seller admin page after registration".

## What Changes

- Redesign the seller admin dashboard into a clear daily cockpit: at-a-glance
  business health, orders needing action, stock health, and payouts.
- Mobile-first, vernacular (Hindi/English) presentation consistent with Seller Studio;
  plain-language summaries instead of dense grids.
- Keep the existing shop switcher and the data the dashboard already loads
  (`sellerMe`, orders, listings); reorganize and elevate it, don't remove it.
- Provide a clear navigation hub to the other seller areas (storefront, products,
  profile/KYC) without breaking existing routes.

Out of scope: landing page (Change 1), registration/email (Change 2), the
inventory/product upload engine itself (Change 4 — this change links to it, does not
build it).

## Capabilities

### New Capabilities
- `seller-dashboard`: The authenticated seller admin home — what key information and
  actions it surfaces (orders needing action, business health, stock health, payouts)
  and the navigation it provides to other seller areas.

### Modified Capabilities
<!-- None; the current dashboard has no spec. Captured here as a new capability. -->

## Impact

- **Portal:** `apps/seller-portal/src/app/page.tsx` (dashboard redesign),
  `apps/seller-portal/src/components/seller-shell.tsx` (navigation).
- **API:** likely read-only additions/aggregations in `apps/api/src/sellers`,
  `orders`, `listings`, `finance` for dashboard summaries; no destructive changes.
- **Docs:** update `docs/AI_PROGRESS.md`, `docs/TRACKING.md`, `docs/START-HERE.md`,
  `README.md`, `docs/INDEX.md` to reflect the redesigned admin hub.
- No breaking changes to existing seller routes.
