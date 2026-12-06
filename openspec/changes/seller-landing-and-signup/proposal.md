# Proposal

## Why

Today a shopkeeper's first contact with ApnaCity's seller side is the `/register`
wizard itself — there is no page that explains *why* a local shop should sell on
ApnaCity, what it costs, or how fast it is to start. For a non-technical local
shopkeeper (the core audience) this is a steep, cold entry. Amazon's "Sell on
Amazon" funnel is dense, jargon-heavy and desktop-first; our opportunity is a
mobile-first, vernacular, trust-forward landing page that gets a local shop from
"curious" to "started" in one screen. This is the front door of the larger seller
redesign and must exist before registration can be re-pitched.

## What Changes

- Add a public **"Sell on ApnaCity" seller landing page** — the dedicated first
  landing page for prospective sellers (distinct from the customer marketplace home).
- Present the value proposition for local shopkeepers: list in ~2 minutes, your own
  shop page is built for you, reach nearby customers, transparent commission/fees,
  trust signals (real local shops).
- Provide **Hindi/English language toggle** on the landing page (the Seller Studio
  shell already carries vernacular copy — extend it to the funnel entry).
- Present a single, unmistakable **primary call-to-action** ("Start selling" /
  "अपनी दुकान शुरू करें") that routes into the seller registration flow.
- Surface, as a preview promise, that **completing registration will create the
  seller's own public shop page** — setting the expectation that Change 2 fulfils.
- Mobile-first, accessible layout consistent with the existing Seller Studio visual
  language.

Out of scope for this change: the registration form/email verification itself
(Change 2 `seller-registration-email-and-page`), the admin dashboard (Change 3),
and inventory/product upload (Change 4). This change only delivers the landing page
and the entry point into registration.

## Capabilities

### New Capabilities
- `seller-onboarding-landing`: The public-facing seller acquisition landing
  experience — value proposition, language toggle, trust signals, and the single
  entry point (CTA) that routes a prospective seller into registration. Owns how
  ApnaCity presents and funnels prospective local-shop sellers before sign-up.

### Modified Capabilities
<!-- None. No existing capability's requirements change; registration behavior is
     introduced in Change 2, not here. -->

## Impact

- **New app route:** `apps/seller-portal/src/app/sell/page.tsx` (or the project's
  chosen public landing path) — a public, unauthenticated page.
- **Routing/CTA:** links into the existing `apps/seller-portal/src/app/register`
  flow; no change to registration logic in this change.
- **Shared UI:** may reuse/extend components from `apps/seller-portal/src/components`
  (e.g. the Seller Studio shell styling, language toggle).
- **No API changes**, no database changes, no changes to customer web or admin apps.
- **No breaking changes.**
