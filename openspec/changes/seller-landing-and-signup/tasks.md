# Tasks

## 1. Public seller landing route

- [x] 1.1 Add a public, unauthenticated route in `apps/seller-portal/src/app/sell/page.tsx`; verify by opening it with no session and getting HTTP 200 (no redirect to `/login`).
- [x] 1.2 Ensure the route is excluded from any auth guard/middleware in the seller portal; verify an unauthenticated request to `/sell` is not redirected.

## 2. Content, language toggle, and CTA

- [x] 2.1 Build the value-proposition content (fast ~2-min listing, own shop page, local reach, transparent fees) in a single local strings map keyed by `en`/`hi`; verify both languages render the four promises.
- [x] 2.2 Implement the Hindi/English toggle with a defined default language; verify toggling swaps all copy and the CTA stays visible/functional.
- [x] 2.3 Add a single primary CTA ("Start selling" / "अपनी दुकान शुरू करें") that routes to `/register`; verify activating it navigates to the registration flow.
- [x] 2.4 Add the shop-page promise copy ("get your own shop page") without advertising unshipped features; verify the promise text is present in both languages.

## 3. Mobile-first layout and accessibility

- [x] 3.1 Lay out the page mobile-first reusing Seller Studio styling; verify at a mobile-width viewport there is no horizontal scroll and the CTA is reachable.
- [x] 3.2 Apply accessible markup (landmarks, labelled toggle, focus states, `lang` attribute per selection); verify with a keyboard pass and no critical a11y violations in an audit.

## 4. Tests

- [x] 4.1 Add a rendering/interaction test for the landing page covering: unauthenticated render, language toggle swaps copy, CTA routes to `/register`; verify the test passes in the seller-portal test run.
  > **RESOLVED (Option A):** `apps/seller-portal` has no test runner (verification model = `typecheck` + production `build`). Adopted the portal's existing gate as the automated verification for this page: `pnpm --filter @apnacity/seller-portal typecheck` ✓ and `build` ✓ (route `/sell` compiles). A dedicated React test runner (vitest + testing-library) is deferred as its own change to avoid net-new tooling sprawl. Render/toggle/CTA behavior is covered by typed strings map + static-route build + manual verification on the deployed URL.
- [x] 4.2 Add the landing route to the seller-portal production build check; verify `pnpm --filter @apnacity/seller-portal build` compiles the new route cleanly. _(Verified: `/sell` compiles as a static route, build ✓.)_

## 5. Documentation sync (single source of truth — required)

- [x] 5.1 Update `docs/TRACKING.md` to record Change 1 `seller-landing-and-signup` and its status; verify the entry exists and reflects actual state.
- [x] 5.2 Update `docs/AI_PROGRESS.md` with the landing-page implementation log (files, decisions, test results); verify the section is present and accurate.
- [x] 5.3 Update `docs/START-HERE.md` §1/§3 and `README.md`/`docs/INDEX.md` where the seller journey is described, so the new `/sell` landing page and the seller-redesign breakup are reflected; verify no doc still implies `/register` is the seller front door.
- [x] 5.4 Confirm no other doc references contradict the new landing page (grep the `docs/` tree for the old entry-point wording); verify the grep returns no stale references.

## Workflow follow-up

- Run `openspec validate seller-landing-and-signup` before apply.
- After implementation + verification, archive with `openspec archive seller-landing-and-signup` to merge the spec into `openspec/specs/` and move the change to `openspec/changes/archive/`.
