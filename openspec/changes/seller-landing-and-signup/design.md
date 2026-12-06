# Design

## Context

See `proposal.md` (Why). The seller portal (`apps/seller-portal`, Next.js) already
ships a Seller Studio visual language (`components/seller-shell.tsx`) with vernacular
copy (`अपनी दुकान, ऑनलाइन`) and a 3-step `/register` wizard, but has **no public
seller landing page** — `/register` is the de-facto front door. This change adds the
missing front door only; registration mechanics are untouched here.

Audience constraint that shapes everything: the target seller is a **non-technical
local Indian shopkeeper on a phone**, not a professional e-commerce operator. This is
the deliberate point of difference from Amazon Seller Central, which optimizes for
catalog-savvy pro sellers on desktop.

## Goals / Non-Goals

**Goals:**
- A single, mobile-first public page that converts a curious local shopkeeper into
  someone who taps "Start selling".
- Communicate four promises plainly: fast (~2 min to list), effortless (your shop
  page is built for you), local reach (nearby customers), fair (transparent fees).
- Vernacular-first: Hindi/English toggle, plain language, no e-commerce jargon.
- One unambiguous primary CTA routing into `/register`.

**Non-Goals (design-level boundaries):**
- No registration form, email verification, or account creation logic (Change 2).
- No authenticated/admin surfaces (Change 3).
- No product/inventory concepts (Change 4).
- No new backend, API, or DB work — this is a static, public, client-rendered page.

## Decisions

### D1 — "Beat Amazon on the seller side" = radical simplicity for local shops
Rather than mirror Amazon Seller Central's dense, feature-maximal funnel, the landing
page optimizes for a shopkeeper with a phone and no catalog skills: large tap targets,
one message per fold, photo/trust-led rather than spec-led, vernacular copy.
- *Why over alternative:* Cloning Amazon's pro-seller funnel would alienate the exact
  audience (local shopkeepers). The defensible edge for this market is approachability
  and local trust, not feature parity.

### D2 — Landing page lives in the seller-portal app at a public route
Place at `apps/seller-portal/src/app/sell/` as a public (unauthenticated) route,
reusing Seller Studio styling. CTA deep-links to the existing `/register` flow.
- *Why over alternative:* Keeps all seller-facing surfaces in one app; avoids a new
  deployable; reuses existing design tokens. Alternative (put it on the customer `web`
  app) was rejected — it would split the seller journey across two apps.

### D3 — Language toggle is client-side, landing-scoped for now
Hindi/English toggle implemented locally on the landing page (no global i18n
framework introduced in this change).
- *Why over alternative:* A full i18n system is a larger cross-cutting change; scoping
  the toggle to this page unblocks the funnel now and lets a project-wide i18n decision
  be made later without blocking Change 1.

### D4 — "The store also creates a seller page" — set expectation here, fulfil in Change 2
**ASSUMPTION (flagged for user confirmation):** "the store creates a seller page" is
interpreted as *Reading A* — on completing registration, the seller's **public shop
storefront page** (the existing `apps/web/.../shop/[slug]` concept, with subdomain
`<shop>.apnacity.com`) is auto-built and polished. This change does not build that; it
only *advertises the promise* on the landing page ("Get your own shop page, free").
The actual auto-creation is Change 2's work.
- *Why this interpretation:* The codebase already has `shop/[slug]` + subdomain
  storefronts; Reading A builds on existing structure rather than inventing a parallel
  "seller profile" concept. If the user intends Reading B (a separate, richer public
  *seller profile* page distinct from the shop), the landing copy and Change 2 scope
  change — this decision must be confirmed before Change 2.

## Risks / Trade-offs

- [D4 assumption is wrong — user meant a separate seller profile, not the shop page]
  → Only landing *copy* is affected in this change (cheap to change); the structural
  cost lands in Change 2. Flagged as an open question below; resolve before Change 2.
- [Landing-scoped language toggle diverges from a future global i18n approach]
  → Keep copy in a single local strings map so it can be lifted into a global i18n
  layer later without rework.
- [Over-promising on the landing page vs. what registration delivers]
  → Keep claims to what Changes 2–4 will actually ship; avoid advertising features not
  yet scoped.

## Migration Plan

- Net-new public route; nothing to migrate. Deploy is additive.
- Rollback = remove the route; no data or API surface touched.

## Open Questions

- **O1 (must resolve before Change 2, safe to defer past Change 1):** Is "the store
  creates a seller page" Reading A (auto-build the shop's public storefront page) or
  Reading B (a separate, richer public seller profile)? Change 1 only shows the promise
  as copy, so it does not block here — but Change 2's data model and routing depend on
  the answer.
