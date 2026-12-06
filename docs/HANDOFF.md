# Hypercom / ApnaCee — developer and LLM handoff

Last reconciled: **2026-12-06**. This update is documentation-only; it does not
modify running applications, Cloudflare, credentials or database records.

## 1. Start here

- Working repository: `/Users/D073341/work/hyperecom`.
- Product branding: **ApnaCee**. Internal namespace, database and package names
  still use **apnacity**; do not mass-rename them as a branding cleanup.
- [Live status](LIVE-STATUS.md) records verified deployment observations.
- [Access guide](ACCESS_AND_CREDENTIALS.md) lists URLs and demo credentials.
- [Full index](INDEX.md) maps the remaining documents.
- Root `AGENTS.md` directs future coding agents here.

The working tree contains extensive existing modified and untracked files.
The deployment used working-tree source, not an established release commit.
Preserve existing changes; check `git status` before edits. Do not claim the
current changes have been committed or pushed.

## 2. What was implemented and deployed

| Area | Current implementation | Main source |
|---|---|---|
| Seller registration | Existing Account → Business/KYC → Shop wizard; merchant sidebar removed in favor of a standalone header; shop creation continues to dashboard | `apps/seller-portal/src/app/register/page.tsx` |
| Shop URLs | Backend defaults and portal URL helper use `rudicooli.com`; marketplace remains `apnacee.rudicooli.com` | `apps/api/src/{shops,sellers,admin}/*.service.ts`, `apps/seller-portal/src/lib/session.ts` |
| Storefront routing | Existing middleware supports shop host labels; working public form is `{slug}.rudicooli.com` | `apps/web/src/middleware.ts`, `apps/web/src/app/shop/[slug]/page.tsx` |
| Admin UI | Overview, Sellers, Customers, KYC Queue, Storefronts; login is saved in the admin session helper | `apps/admin-portal/src/app/page.tsx`, `src/lib/session.ts` |
| Admin API | List/detail reads, seller approve/reject/suspend, customer block/activate, shops, overview, settlement/audit reads | `apps/api/src/admin/{admin.controller,admin.service,admin.module}.ts` |
| Role guard | Reads handler roles, falling back to controller roles; regression test added | `apps/api/src/auth/auth.guard.ts`, `auth.guard.spec.ts` |
| Shared client | Admin request helpers and seller/customer row types | `packages/api-client/src/index.ts` |
| Seed | Demo admin account with SUPER_ADMIN added to existing demo seed | `infrastructure/seed-demo-accounts.ts` |
| Public routing | Seller/API path rules restored on the marketplace; public admin/seller/API hosts and existing shop wildcard route to their services | Cloudflare remote tunnel configuration; bootstrap template in `infrastructure/bootstrap/20-deploy-tunnel.sh` |

Auto-approve is a **development shortcut**, not actual identity verification.
The registration UI defaults `autoApproveDev` to true and the shop handler calls
the dev approval endpoint for a non-approved seller. Do not describe this as a
production-compliant KYC or verified-email flow.

## 3. Verified results and scope

Last deployment verification on 2026-12-06:
- Four application deployments completed rollout; final API/admin patch completed.
- Public marketplace, seller registration, admin page and example shop returned 200.
- Example storefront showed `Demo Store` with `demo-store.rudicooli.com`.
- Authenticated admin overview returned 200; CUSTOMER token on that endpoint returned 403.
- Role guard regression suite: 7 tests passed; API/admin/seller/web TypeScript checks passed.
- No full browser onboarding/refresh test, new full database integration run, or
  checkout/payment acceptance test was performed in that verification.

Documentation-session recheck: core deployments ready (API 2/2, web 2/2,
seller 1/1, admin 1/1); four public pages above returned 200. MinIO remains 0/1.
These are dated observations, not a guarantee of future availability.

## 4. Known gaps — do NOT report these as complete

### Security and account management (highest priority)
- Admin controller permits SUPER_ADMIN and CITY_ADMIN, but management methods do
  **not** enforce city scope. CUSTOMER denial was tested; CITY_ADMIN isolation was
  not implemented/verified. Treat the console as global-admin-only operationally
  until scope enforcement is added. Do not grant CITY_ADMIN for restricted access.
- Public demo admin credentials are weak and documented. Rotate/replace them and
  restrict admin exposure before relying on the service for real operations.
  This documentation update does not rotate them.
- Seller actions invoke the seller transition then write audit in a separate
  transaction. Do not claim seller mutation and audit are atomic. Customer status
  mutation/audit uses a shared transaction. Full privileged-action review remains.
- Verify blocked-user/session revocation, suspended-seller publication restrictions,
  development bypass gates, and cross-tenant access before production use.

### Admin completeness and data accuracy
- Lists are capped with `take`; there is no complete cursor/page browsing UI yet.
  'All sellers/customers' describes intent, not guaranteed exhaustive results.
- Customer list currently means users with `seller: null`; it can include non-buyer
  staff and omit sellers who also buy. Customer detail spend uses recent 50 orders;
  overview GMV aggregates all orders. These are not audited lifetime revenue metrics.
- Detail API endpoints exist, but detail drawers, seller reinstate, and full
  settlement/audit management screens were not delivered in the five-tab UI.
- UI buttons and API return types need state-machine/error-path acceptance testing.

### Seller and storefront completeness
- Mandatory first shop is the desired UI journey, not proof of an unskippable
  server-side onboarding invariant. Verify deep links, resumption, retries and races.
- No production email verification was added. Existing draft/session recovery,
  including `ensureValidSessionForKyc`, needs review; do not assume safe recovery.
- Shop creation stores domain/SSL state; this is not proof of per-shop certificate
  issuance. Public HTTPS currently terminates at Cloudflare's existing wildcard.
- No second storefront engine was added. Preserve shared listing/inventory records.
- Bulk import, redesign completion and mobile apps are not certified as delivered
  merely because corresponding modules/proposals exist.

### Infrastructure and recovery
- Disk media driver is configured; unavailable MinIO is not the current media path.
- `deploy-dev.sh` recreates `apnacity-env` from a template, applies data manifests,
  rebuilds four images and tolerates some errors. Review before reuse: do not
  overwrite live secrets or mistake its success banner for complete verification.
- Bootstrap tunnel setup sends a full ingress array. Preserve path rules, reserved
  host rules and unrelated services. Its DNS setup does not guarantee restoration
  of every explicit public-host record; validate after disaster recovery.
- Old runbooks contain historical capacity and test counts. Check live nodes,
  services, persistent storage, backup state and secret settings before deployment.

## 5. Next safe work sequence

1. Preserve and inventory the dirty tree; establish a reviewed release commit later.
2. Harden global/city admin authorization, production bypass controls and audit atomicity.
3. Browser-test admin sign-in/reload/logout and seller creation/resume/shop preview
   on desktop/mobile; verify user restrictions server-side.
4. Correct admin customer classification, pagination and financial metric definitions.
5. Make deploy/backup/restore reproducible without destructive secret replacement;
   reconcile actual Cloudflare ingress/DNS with the recovery kit before running it.
6. Finish OpenSpec design/spec/task artifacts against the tested implementation.
   Proposal status alone does not mean code is missing or requirements are fulfilled.

## 6. Historical documents and specification precedence

Older sections of TRACKING, AI_PROGRESS, build guides and legacy notes are history
or planned requirements. Dates, old domains and previous 'next step' statements
there are not live instructions. OpenSpec proposals (including path-only/deferred
subdomain designs) remain unarchived planning material and can differ from running
code. Use LIVE-STATUS for deployment and this handoff for implementation gaps;
resolve intended-behavior conflicts explicitly rather than silently changing infra.
