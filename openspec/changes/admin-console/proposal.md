# Proposal

> **Reconciliation 2026-12-06:** unarchived planning artifact; actual implementation and known gaps are in `/Users/D073341/work/hyperecom/docs/HANDOFF.md`, routing in `docs/LIVE-STATUS.md`. Nested shop domains, path-only deferral, CITY_ADMIN scope and full completion claims below must not override verified state.


## Why

ApnaCee needs a single operations console where platform admins can see and
manage **all sellers** and **all customers**. Today `apps/admin-portal` is only a
placeholder page, and the API has an `AdminService` (approval queues, audited
seller actions) but no HTTP controller exposing it — so none of it is usable.

## What Changes

- Expose the existing `AdminService` over a new, role-guarded
  `apps/api/src/admin/admin.controller.ts` (`GET/POST /admin/…`).
- Add full management reads: list/search sellers, seller detail, list/search
  customers, customer detail, storefronts, KYC queue, settlements, audit log,
  and an overview (counts + GMV).
- Add privileged actions: approve/reject/suspend seller, block/activate customer
  (all audited; destructive actions require a reason).
- Build the `apps/admin-portal` UI: admin login, Overview, Sellers, Customers,
  KYC Queue, and Storefronts screens.
- Guard every route with roles `SUPER_ADMIN` / `CITY_ADMIN`.

## Capabilities

### New Capabilities
- `admin-console`: The platform operations console — what admins can see and do
  over sellers, customers, storefronts and the KYC approval queue, and the
  audit/role guarantees around those actions.

## Impact

- **API:** new `apps/api/src/admin/admin.controller.ts`; extended `admin.service.ts`.
- **Portal:** `apps/admin-portal/src/app/page.tsx` (console), `lib/session.ts`,
  `next.config.mjs` (API proxy), `globals.css` (design tokens).
- **Shared:** `packages/api-client/src/index.ts` (admin methods + row types).
- **Docs:** `README.md`, `docs/SELLER-REDESIGN.md`, `.env.example`
  (`ROOT_DOMAIN`, `NEXT_PUBLIC_STORE_ROOT_DOMAIN`).
- No breaking changes to existing seller/customer routes.
