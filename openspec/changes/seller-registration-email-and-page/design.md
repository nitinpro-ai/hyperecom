# Design

> **Reconciliation 2026-12-06:** unarchived planning artifact; actual implementation and known gaps are in `/Users/D073341/work/hyperecom/docs/HANDOFF.md`, routing in `docs/LIVE-STATUS.md`. Nested shop domains, path-only deferral, CITY_ADMIN scope and full completion claims below must not override verified state.


## Context

See `proposal.md` (Why). Today `apps/seller-portal/src/app/register/page.tsx` is a
3-step wizard (Account → KYC → Shop) with **no email verification**, and on completion
it `router.push("/")` into the seller dashboard. The customer web already has a public
shop page template at `apps/web/src/app/shop/[slug]/page.tsx`, but a newly registered
seller's shop is **not auto-built/published** as part of signup.

This change implements two concept-level pages the marketplace requires:
- **One main entry page** — the single page a user lands on after login/register.
- **A per-seller public page** — auto-created for every seller on registration.

## Goals / Non-Goals

**Goals:**
- Email-verified seller registration (account only fully active after email confirm).
- A clear, single **post-auth redirect target** for each role.
- **Auto-create and publish each seller's public shop page** on registration.
- Build on existing surfaces (`shop/[slug]`, atomic seller-register) — no rewrites.

**Non-Goals:**
- Admin dashboard redesign (Change 3), inventory/products (Change 4).
- Wildcard subdomain infrastructure (deferred — see D3).
- Customer (buyer) onboarding changes beyond the shared entry page.

## Decisions

### D1 — Post-auth redirect: role-based, to one page each
After login OR register, redirect to a single destination per role:
- **Customer** → the main marketplace entry page (customer web home).
- **Seller** → their seller dashboard (the seller portal home), which is the seller's
  "one page" after auth.
- *Why:* a marketplace has two audiences; each has exactly one natural home. The
  concept's "one page after login" is role-scoped, not a single global page for
  everyone. Alternative (everyone → marketplace) was rejected: a seller logging in
  expects their shop cockpit, not to shop.

### D2 — Per-seller page is auto-created and published on registration
On successful registration (after email verification + shop step), the system
auto-creates the seller's public shop page and marks it publicly visible, reusing the
existing `shop/[slug]` surface. The seller does not design it; it is generated from
their shop + products.
- *Why:* this is the core ApnaCee promise ("your own shop page, free") and Change 1's
  advertised outcome. Reuses the existing public shop template rather than a new page.

### D3 — Per-seller page address: path-based now, subdomain later
Address the per-seller page as **`/shop/<slug>`** on the public web host
(`apnacee.rudicooli.com/shop/<slug>`). Subdomain form (`<slug>.apnacee.rudicooli.com`)
is a later enhancement.
- *Why over subdomain-first:* path-based works on the live tunnel today with zero new
  infrastructure. Subdomains need a wildcard DNS record + wildcard tunnel ingress +
  per-shop host routing — valuable, but it should not block the feature. The slug is
  the stable identity either way, so a later move to subdomains is additive.

### D4 — Email verification: link or OTP, verification gates activation
Registration issues an email verification (link or 6-digit OTP). The seller account is
created but the shop is only **published** once email is verified, preventing
unverified/spam shops from going public.
- *Why:* trust. Keeps the atomic seller-register transaction but adds a verified gate
  before the public page is live. Exact transport (link vs OTP) is an implementation
  choice in tasks; both satisfy the spec.

## Risks / Trade-offs

- [Email delivery not yet wired in this environment] → Spec requires verification
  behavior; tasks must include a working dev transport (or a documented dev-bypass for
  the homelab) so the flow is testable end-to-end. Surface, don't hide.
- [Path-based now, subdomain later could feel like rework] → Mitigated: slug is the
  identity; subdomain is additive host-routing, not a redesign.
- [Auto-publish an empty shop (no products yet)] → Page must render gracefully with
  zero products ("coming soon" state) so a just-registered seller's page isn't broken.

## Migration Plan

- Additive: new verification step + auto-publish on registration. Existing sellers
  unaffected; existing `shop/[slug]` pages keep working.
- Rollback: disable the verification gate + auto-publish flag; no destructive change.

## Open Questions

- None blocking. Subdomain addressing (D3) and email transport specifics (D4) are
  deferrable without changing the specs or task breakdown.
