# AI Progress Log — Seller Registration & Authentication Architecture

> **Current reconciliation (2026-12-06):** read [HANDOFF](HANDOFF.md) and [LIVE-STATUS](LIVE-STATUS.md) first. Older status tables, test counts, optional-shop flows, domains and scaffold instructions below are historical/planned, not current deployment instructions.

## 1. Architecture & Root-Cause Diagnosis

### Identified Issues
1. **Container Boot Crash (`apps/api/src/main.ts`)**:
   - Direct runtime import `import { json, urlencoded } from "express"` failed inside the pnpm container image (`Cannot find module 'express'`) because `express` is a transitive dependency of `@nestjs/platform-express`.
   - **Resolution**: Switched to `NestFactory.create<NestExpressApplication>(AppModule)` and `app.useBodyParser("json", { limit: "10mb" })` with a type-only import.
2. **Non-Atomic Seller Signup & Storefront Coupling**:
   - Previously, seller registration split user creation (`POST /v1/auth/register`) and seller KYC creation (`POST /v1/sellers/register`) across separate requests and pushed users into a mandatory Step 3 storefront screen.
   - If the second request failed (e.g., invalid PAN, duplicate PAN, or expired session), an orphaned `User` record remained in PostgreSQL without a `Seller` profile, causing subsequent retries with the same email/phone to fail with `409 Conflict` (`EMAIL_TAKEN` / `PHONE_TAKEN`).
   - **Resolution**:
     - Added atomic **`POST /v1/auth/seller-register`** (`AuthService.registerSellerAccount`) that validates all account + business/KYC fields upfront (`name`, `email`, `phone`, `password`, `legalName`, `displayName`, `businessType`, `pan`, optional `gstin`), checks duplicate `email`, `phone`, and `pan` (`PAN_TAKEN`), and executes a single `prisma.$transaction(...)` creating `User` + `UserRole (CUSTOMER, SELLER_OWNER)` + `Seller` + `OutboxEvent`s. Any failure rolls back the entire transaction cleanly.
     - Updated `SellersService.register` (`POST /v1/sellers/register`) to normalize PAN/GSTIN, prevent duplicate PAN (`PAN_TAKEN`), and support upgrading an existing user account into a seller account without requiring a storefront.
3. **Multi-Replica Session Refresh & Password Recovery**:
   - `deploy/api` runs multiple replicas with `InMemoryRefreshStore`. If `/v1/auth/refresh` hit a different pod than the one that issued the token family, refresh failed with `401`.
   - No password recovery endpoint or UI existed.
   - **Resolution**:
     - Added HMAC-signed stateless fallback verification in `AuthService` for multi-replica refresh and password reset tokens, while preserving stateful `RefreshFamilyService` rotation and reuse/theft revocation.
     - Added `POST /v1/auth/password-reset/request` and `POST /v1/auth/password-reset/confirm`.
4. **UI/UX & Accessibility (`apps/seller-portal`)**:
   - Redesigned `/login` and `/register` with mobile-first responsive layouts, accessible form controls (`aria-invalid`, `aria-describedby`, `role="alert"`), show/hide password toggles, password strength meter, real-time validation, password recovery flow, and standalone seller registration that completes **without requiring a storefront**.

## 2. Implementation Status
- [x] Fix `apps/api/src/main.ts` body parser configuration without direct `express` runtime import
- [x] Implement atomic `POST /v1/auth/seller-register`, password reset endpoints (`POST /v1/auth/password-reset/request` & `/confirm`), and multi-replica refresh fallback in `apps/api/src/auth/*` and `apps/api/src/sellers/*`
- [x] Update `packages/api-client/src/index.ts` and `apps/seller-portal/src/lib/session.ts`
- [x] Redesign `apps/seller-portal/src/app/login/page.tsx` and `apps/seller-portal/src/app/register/page.tsx`
- [x] Execute unit, integration, and E2E tests + desktop/mobile viewport verification

## 3. Test & Verification Summary (`PASS`)
- **Typecheck (`pnpm typecheck`)**: `18/18` tasks passed (`0` errors).
- **Unit & Integration Tests (`vitest run`)**: `6/6` test suites (`39/39` tests) passed against live PostgreSQL (`192.168.2.107:30432`), including `src/auth/seller-auth.integration.spec.ts` (atomic seller registration without storefront, invalid input rejection, duplicate email/phone/PAN prevention with zero orphaned rows, cross-replica session refresh, password recovery, and logout revocation).
- **Production Build (`pnpm --filter @apnacity/seller-portal build`)**: `8/8` static routes compiled and prerendered cleanly.
- **Live Cluster E2E (`http://192.168.2.107:30400` & `http://192.168.2.107:30281`)**:
  - `api` (`2/2` Running, `0` restarts) and `seller-portal` (`1/1` Running, `0` restarts).
  - Desktop & Mobile viewport HTTP 200 verification across `/login`, `/register`, `/`, `/products`, and `/products/new`.
  - Verified atomic seller registration without a storefront, duplicate prevention (`409`), protected route guards (`401`/`200`), token refresh, password reset, product photo upload/serving (`/v1/media/upload-base64` -> `/v1/media/raw/:id`), and logout (`204`).

---

# AI Progress Log — Phase 2: Seller Onboarding & Storefront Management

## 1. Root-Cause Diagnosis (pre-existing gaps blocking Phase 2)

1. **Broken storefront ownership (security).** `POST /shops` (`apps/api/src/shops/shops.controller.ts`) accepted a client-supplied `sellerId` and used it without verifying the authenticated user owned that seller — one seller could create a shop under another seller's id. **Fix:** `sellerId` is now derived **only** from the JWT (`user.sub`); the client value is ignored. A central `getOwnedShop/update/updateSettings` ownership check (`shop.sellerId === seller.id`) gates every owner route and returns `FORBIDDEN` (→403) without leaking data.
2. **No duplicate / orphan prevention.** A seller could create unlimited shops with identical names in the same city. **Fix:** `ShopsService.create` now blocks a duplicate `(sellerId, cityId, slugify(name))` with reason `DUPLICATE_NAME` (→409). Multi-shop (branches) is still allowed across different names/cities. Slug base now reuses `slugify()` from `sellers.core` (previously duplicated inline and divergent).
3. **No storefront edit/management backend.** `logoMediaId`, `bannerMediaId` and the whole `ShopSettings` row existed in the schema but were never writable. **Fix:** new `GET /shops/mine`, `GET /shops/:id`, `PATCH /shops/:id` (name/description/logo/banner/status), `PATCH /shops/:id/settings` (delivery mode, return policy, min order, locale). Branding reuses the existing `POST /v1/media/upload-base64` with `kind=LOGO|BANNER`; reads resolve `mediaId → /v1/media/raw/:id` URLs.
4. **Business profile was write-once; no onboarding resume.** **Fix:** `PATCH /sellers/me` (`SellersService.updateProfile`) edits legalName/displayName/businessType/gstin (PAN immutable; GSTIN re-validated via existing `isValidGstin`), emitting `seller.updated.v1`. The onboarding wizard now persists in-progress input to `localStorage` (never the password) so a half-finished profile survives reload/resume.
5. **UI gaps.** New mobile-first, accessible Storefront Management UI: `/storefronts` (list + create with live subdomain preview) and `/storefronts/[id]` (branding upload with preview, details, settings, pause/re-activate, public URL). Added editable Business Profile card to the wizard, a "Storefronts & Branding" nav item, and a "Manage" link on dashboard shop cards. Phase 1 `/login` + `/register` auth flow left intact.

## 2. Files changed
- API: `apps/api/src/shops/shops.service.ts`, `shops.controller.ts`; `apps/api/src/sellers/sellers.service.ts`, `sellers.controller.ts`.
- Client: `packages/api-client/src/index.ts` (new `OwnedShop`/`SellerOverview` types + `myShops`, `getShop`, `updateShop`, `updateShopSettings`, `updateSellerProfile`).
- Portal: new `apps/seller-portal/src/app/storefronts/page.tsx` + `storefronts/[id]/page.tsx`; edited `register/page.tsx`, `components/seller-shell.tsx`, `app/page.tsx`.
- Tests: extended `apps/api/src/shops/shops.integration.spec.ts` (ownership, dedup, update+event, settings, updateProfile).

## 3. Test & Verification Summary (`PASS` — results actually executed)
- **Typecheck (`pnpm typecheck`)**: `18/18` tasks passed, `0` errors (2026-11-18).
- **Unit & Integration (`pnpm --filter @apnacity/api test`, live DB `192.168.2.107:30432`)**: `45/45` suites, **`253/253` tests passed**. `shops.integration.spec.ts` grew to `8` tests covering: cross-seller read/update → `FORBIDDEN` (no mutation); duplicate name same city → `DUPLICATE_NAME`, different city allowed; slug `-2` collision across different sellers; `update` persists branding mediaIds + emits `shop.updated.v1`; `updateSettings` persists + non-owner blocked; `updateProfile` persists, rejects bad GSTIN, PAN immutable.
- **Production build (`pnpm --filter @apnacity/seller-portal build`)**: `9/9` routes compiled; new `/storefronts` (static) and `/storefronts/[id]` (dynamic) build cleanly.
- **Live public API (existing image)**: `GET /v1/storefront/resolve?slug=demo-store` and `GET /v1/cities` still serve correctly — Phase 1 / public reads intact.

## 4. Live-cluster deploy & E2E (RUN 2026-11-18 — PASS)
- Built + pushed `hyperecom-api` and `hyperecom-seller` images and rolled `deploy/api` + `deploy/seller-portal` (fresh pods, 0 restarts). **Deploy gotcha hit:** `deploy-dev.sh` launched via a background/relative path computed `REPO_DIR` wrong and rsynced stale source → Docker layer-cache rebuilt the OLD app (new routes still 404). Fixed by rsyncing with an **absolute** `$REPO_DIR`, verifying the new source is on the VM (`grep "shops/mine"`), then rebuilding `--no-cache`. Always confirm a changed file is on the VM before building.
- Live HTTP E2E against `http://192.168.2.107:30400` with the demo seller + a throwaway Seller B:
  - `GET /v1/shops/mine` → owned shops with branding + settings (was 404 pre-deploy).
  - `PATCH /v1/shops/:id` (description) and `PATCH /v1/shops/:id/settings` (deliveryMode=SELF, minOrder=₹99, return policy) persist.
  - Duplicate name in same city → **409**.
  - **Ownership/isolation:** Seller B `GET` and `PATCH` of Seller A's shop → **403** each; A's data unchanged.
  - `PATCH /v1/sellers/me` with a bad GSTIN → **400**.
  - Seller-portal `/storefronts` and `/` → HTTP 200 (new "Storefront Management" UI rendered); public `storefront/resolve` still serves `demo-store` (Phase 1 intact).
- **PASS/FAIL:** Implementation, typecheck, integration tests, portal build, live deploy, and live HTTP E2E (incl. cross-seller 403) = **PASS**. Remaining manual step: an in-browser click-through of logo/banner upload on `/storefronts/[id]` (the upload endpoint + persistence are covered by API tests + the live PATCH checks).

## 5. Dev-cluster deploy hardening + fast dev overlay (2026-11-18 — PASS)
Motivated by a ~1h loss to a silent stale-source deploy. Changes (all in `infrastructure/`):
- **`deploy-dev.sh`**: `REPO_DIR` now resolved from `${BASH_SOURCE[0]}` (not `$0`) so a background/non-root CWD can't rsync stale source; post-rsync guard aborts if the tree didn't land; auto `rollout restart` after push (`:latest` makes `apply` a no-op).
- **Dev overlay (fast iteration, no rebuild):** new minimal `infrastructure/docker/Dockerfile.dev` (Node+pnpm only) + `apps-dev/{api,seller-portal}.dev.yaml` that bind-mount the VM's `/tmp/hyperecom` and run watch mode (`tsx watch` / `next dev`), same Services so `:30400`/`:30281` are unchanged. New `scripts/dev-sync.sh` pushes edits.
- **Verified live:** api dev `/v1/health` + `/v1/shops/mine` OK; seller dev `/` + `/storefronts` HTTP 200. **Hot-reload proven:** a live edit synced via `dev-sync.sh` was served in **~4s with 0 pod restarts**; revert served in ~2s. Toggle-back to prod images dry-run clean.
- **Gotchas fixed & documented in `CLUSTER.md`:** bind-mount needs polling (`CHOKIDAR_USEPOLLING`/`WATCHPACK_POLLING`) or the watch is blind; `next dev` needs 2Gi + no livenessProbe (OOM/mid-compile-kill loop); a one-time clean `pnpm install` was needed to repair a hostPath store corrupted by a prior `rsync --delete`.




---

# AI Progress Log — Seller Redesign Change 1: Landing Page (`seller-landing-and-signup`)

**Via OpenSpec** (`openspec/changes/seller-landing-and-signup/`). Source of truth =
the change's spec delta (`specs/seller-onboarding-landing/spec.md`). Hub =
`docs/SELLER-REDESIGN.md`.

## 1. What was built
Public, unauthenticated **"Sell on ApnaCee" seller landing page** — the first
dedicated front door for prospective sellers (previously `/register` was the only
entry). Production-grade, mobile-first, bilingual (English + Hindi), conversion-
structured, targeted at non-technical local Indian shopkeepers ("better than Amazon
for local shops" thesis).

- `apps/seller-portal/src/app/sell/page.tsx` — the page (client component).
- `apps/seller-portal/src/app/sell/strings.ts` — `en`/`hi` strings map (kept separate
  so copy can lift into a global i18n layer later).

Sections: sticky nav + language toggle → hero with live shop-page preview card →
stats strip → 4 value promises → 3-step "how it works" → shop-page promise (sets the
"store creates a seller page" expectation, fulfilled by Change 2) → trust → transparent
fees → FAQ accordion → final CTA → footer. Single primary CTA routes to `/register`.
Reuses Seller Studio design tokens (brand teal `#0d7d72`, accent orange `#f0820e`,
`hero-sidebar` gradient). Accessible: `aria-pressed` toggle, focus-visible outlines,
`lang` attribute, landmarks.

## 2. Decisions
- Auth: seller-portal has **no global middleware** (auth is per-page client redirect),
  so `/sell` is public with no guard change needed.
- Testing (Task 4.1): portal has **no test runner**; adopted the portal's existing
  verification gate (`typecheck` + production `build`). A dedicated React test runner
  is deferred as its own change.
- "Store creates a seller page" (D4): landing only advertises the promise; actual
  auto-creation is owned by Change 2 `seller-registration-email-and-page`.

## 3. Verification (executed)
- `pnpm --filter @apnacity/seller-portal typecheck` → PASS (0 errors).
- `pnpm --filter @apnacity/seller-portal build` → PASS; `/sell` compiles as a static
  route (6.74 kB, First Load 109 kB).
- `openspec validate seller-landing-and-signup` → valid.
- Deployed to homelab cluster; live at `http://192.168.2.107:30281/sell`.

---

# AI Progress Log — Rebrand ApnaCity → ApnaCee (`rebrand-apnacity-to-apnacee`, via OpenSpec)

Display-brand rename only (user-visible UI + active docs prose). **No identifiers
changed** — `@apnacity/*` packages, k8s namespace `apnacity`, DB `apnacity`, email
domains `@apnacity.dev/.com`, and `apps/api` wire strings (e.g. `X-ApnaCity-Signature`)
all remain `apnacity`, per the "concept and internals stay the same" requirement.

- UI edited (case-sensitive `ApnaCity`→`ApnaCee`): 23 files across `apps/web`,
  `apps/seller-portal`, `apps/admin-portal`, `packages/ui` — en + hi copy; tagline
  "अपनी दुकान, ऑनलाइन" kept.
- Docs: 12 active docs updated; `docs/legacy/*` left as historical.
- Verify: `pnpm -w typecheck` 18/18 PASS (imports still resolve to `@apnacity/*`);
  zero visible "ApnaCity" left in UI; identifiers confirmed intact.
- `skip_specs: true` (no spec-level behavior change).
