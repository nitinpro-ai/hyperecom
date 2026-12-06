<!--
  SELLER PORTAL REDESIGN — HUB DOCUMENT
  Read this first. It is the single map for the seller-portal redesign.
  Authoritative design/specs live in OpenSpec (openspec/changes/, openspec/specs/).
  This file points to them; it does not duplicate them.
-->

# 🛍️ Seller Portal Redesign — Hub

> **Design map:** read [HANDOFF](HANDOFF.md) and [LIVE-STATUS](LIVE-STATUS.md) for implementation/deployment evidence. Proposals are not completion claims.
> Design & specs live in **OpenSpec** (`openspec/`); this hub maps them and tracks status.

---

## 1. Thesis

Redesign the **seller portal** to beat Amazon **for a non-technical local Indian
shopkeeper** — mobile-first, vernacular (Hindi/English), fast-to-first-listing, and
trust-forward. Not a dense desktop pro-seller console; radical simplicity for local shops.

---

## 2. Source of Truth (read before editing anything)

```
  SELLER-PORTAL BEHAVIOR — authority order
  ============================================================
  1. openspec/specs/              (after archive)  AUTHORITATIVE
  2. openspec/changes/seller-*/   (in-flight)      design + spec deltas
  3. docs/* , Mydocs/*            POINTERS ONLY — never re-specify behavior
     docs/COMPLETE-BUILD-GUIDE.md = historical background (superseded on overlap)
```

Rule: seller **behavior** is defined once, in OpenSpec. Docs link to it; they must
not restate it. This rule also lives in `openspec/config.yaml` (`context`).

---

## 3. Where Things Live (one home each — do not scatter)

| Concern | Home | Notes |
|---|---|---|
| **Design & specs** | `openspec/` | `changes/` (in-flight), `specs/` (durable) |
| **Narrative docs** | `docs/` , `Mydocs/` | Hub = this file; history = `AI_PROGRESS.md`, `TRACKING.md` |
| **Frontend code** | `apps/seller-portal/` | The one seller UI app |
| **Backend code** | `apps/api/src/` | `sellers`, `shops`, `catalog`, `listings`, `inventory` |
| **Deploy** | `infrastructure/kubernetes/` | `seller-portal.yaml` + dev overlay |

---

## 4. The Four Parts (small, sequenced)

```
  [1] landing  -->  [2] registration + shop page  -->  [3] admin dashboard  -->  [4] inventory + products
      front door        verified sign-up, auto page       daily cockpit            guided + bulk upload
```

| # | OpenSpec change | Focus | New capabilities |
|---|---|---|---|
| 1 | `seller-landing-and-signup` | Public "Sell on ApnaCee" landing + entry CTA | `seller-onboarding-landing` |
| 2 | `seller-registration-email-and-page` | Email-verified onboarding + auto public shop page | `seller-registration`, `seller-public-page` |
| 3 | `seller-admin-dashboard` | Redesigned seller admin cockpit | `seller-dashboard` |
| 4 | `seller-inventory-products` | Guided single add + bulk upload + catalog match | `seller-product-catalog`, `seller-inventory` |

---

## 5. Artifact Map (clickable)

| # | Proposal | Design | Spec delta | Tasks |
|---|---|---|---|---|
| 1 | [proposal](../openspec/changes/seller-landing-and-signup/proposal.md) | [design](../openspec/changes/seller-landing-and-signup/design.md) | [spec](../openspec/changes/seller-landing-and-signup/specs/seller-onboarding-landing/spec.md) | [tasks](../openspec/changes/seller-landing-and-signup/tasks.md) |
| 2 | [proposal](../openspec/changes/seller-registration-email-and-page/proposal.md) | _pending_ | _pending_ | _pending_ |
| 3 | [proposal](../openspec/changes/seller-admin-dashboard/proposal.md) | _pending_ | _pending_ | _pending_ |
| 4 | [proposal](../openspec/changes/seller-inventory-products/proposal.md) | _pending_ | _pending_ | _pending_ |

---

## 6. Key Decisions

| ID | Decision | Where recorded |
|---|---|---|
| D4 | "Store creates a seller page" = auto-build the shop's **public storefront page** (`shop/[slug]` + `<shop>.rudicooli.com`) on registration. Owned by Change 2. | Change 1 `design.md` |

---

## 7. Workflow (per part)

```
  propose  ->  design + specs  ->  tasks  ->  apply (code)  ->  verify  ->  archive
   WHY/WHAT     HOW / contract     steps     implementation    check      merge to specs/
```

- Code is written **only** in `apply`, after plan review.
- `archive` merges the change's spec into `openspec/specs/` and moves the change to
  `openspec/changes/archive/`.
- Every implemented change updates affected docs (§2 rule) — the doc-sync task group
  in each `tasks.md` enforces this.

CLI: `openspec list` · `openspec status --change <name>` · `openspec validate <name>`

---

## 8. Status

| # | Planning | Implementation |
|---|---|---|
| 1 | proposal ✅ · design ✅ · specs ✅ · tasks ✅ — **valid** | ✅ **DONE & deployed** — `/sell` live at `https://apnacee.rudicooli.com/seller/sell` |
| 2 | proposal/design exist; specs/tasks incomplete | Existing three-step wizard enhanced; email verification not delivered |
| 3 | proposal exists | Seller dashboard has partial new-seller cards; redesign not certified complete. Separate platform admin console is implemented |
| 4 | proposal exists | Single-add/product listing exists; gallery/image fixes in progress; bulk import not delivered |

> Linked from the master index: [`docs/INDEX.md`](INDEX.md) → §5 OpenSpec.
## 9. Latest updates (Dec 2026)

- **Seller onboarding**: the registration wizard now renders in a clean standalone
  header — the merchant sidebar is removed during onboarding.
- **Mandatory storefront**: the shop subdomain is created automatically and shown
  prominently; storefront URLs are configured for `rudicooli.com` (env-driven
  `ROOT_DOMAIN` / `NEXT_PUBLIC_STORE_ROOT_DOMAIN`).
- **Admin console**: `apps/admin-portal` is now a real admin UI (Overview,
  Sellers, Customers, KYC Queue, Storefronts) backed by a new
  `apps/api/src/admin/admin.controller.ts` (role-guarded + audited).
- **Dev KYC auto-approve** remains the default onboarding path so a new seller
  flows straight through to a live storefront.
