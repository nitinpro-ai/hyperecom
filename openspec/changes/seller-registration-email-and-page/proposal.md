# Proposal

## Why

The seller portal's current `/register` 3-step wizard (Account → KYC → Shop) does
**not verify the seller's email**, and the shop it creates is not turned into a
polished public page as part of onboarding. A trustworthy marketplace needs a
verified contact channel, and the landing page (Change 1) promises each seller "your
own shop page" — this change makes both real, as the second small part of the seller
redesign.

## What Changes

- Add **email verification** to seller registration (OTP or verification link) so an
  account is only fully active once its email is confirmed.
- Streamline the onboarding wizard to be friction-light and mobile-first while
  preserving the existing atomic seller-register behavior and KYC.
- On registration completion, **auto-create and publish the seller's public shop
  page** — building on the existing `shop/[slug]` storefront + subdomain concept
  (`<shop>.apnacity.com`). This is the "store creates a seller page" requirement.
- Keep Phase 1 auth (login, password reset, refresh) intact; no regressions.

Out of scope: landing page (Change 1), admin dashboard redesign (Change 3),
inventory/product upload (Change 4).

## Capabilities

### New Capabilities
- `seller-registration`: Verified seller account creation and onboarding — email
  verification, the onboarding steps, and the post-registration activation of a
  seller account.
- `seller-public-page`: The seller's public shop page that is auto-created on
  registration and resolvable by slug/subdomain, including what is shown and when it
  becomes publicly visible.

### Modified Capabilities
<!-- None yet; registration today has no spec. Behavior is introduced here as new
     capabilities rather than modifying an existing spec. -->

## Impact

- **Portal:** `apps/seller-portal/src/app/register/*` (email verification step,
  streamlined flow).
- **API:** `apps/api/src/auth` (email verification issue/confirm), `apps/api/src/sellers`,
  `apps/api/src/shops` (auto-create/publish shop page on completion).
- **Customer web:** `apps/web/src/app/shop/[slug]` (public shop page — polish/ensure
  it reflects a newly created shop).
- **Email delivery dependency** for verification (OTP/link transport).
- **Docs:** update `docs/AI_PROGRESS.md`, `docs/TRACKING.md`, `docs/START-HERE.md`,
  `README.md`, `docs/INDEX.md` to reflect verified registration + auto shop page.
- Possible DB fields for email-verified state and shop publication status.
