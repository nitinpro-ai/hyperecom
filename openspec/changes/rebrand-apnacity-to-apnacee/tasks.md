# Tasks

## 1. Seller-facing UI (seller portal)

- [x] 1.1 Replace visible "ApnaCity" → "ApnaCee" in `apps/seller-portal/src` (logo/header, layout title, shell, pages); verify no visible "ApnaCity" remains via grep excluding `@apnacity/` and `apnacity.(dev|com)`.
- [x] 1.2 Update the seller landing copy in `apps/seller-portal/src/app/sell/strings.ts` (en + hi, incl. "ApnaCity पर बेचें" → "ApnaCee पर बेचें"); keep the tagline "अपनी दुकान, ऑनलाइन" unchanged; verify both languages show "ApnaCee".

## 2. Customer-facing UI (web)

- [x] 2.1 Replace visible "ApnaCity" → "ApnaCee" in `apps/web/src` (headers, titles, "Sell on ApnaCity" → "Sell on ApnaCee", footer "powered by"); verify no visible "ApnaCity" remains (same grep exclusions).

## 3. Admin + shared UI

- [x] 3.1 Replace visible "ApnaCity" → "ApnaCee" in `apps/admin-portal/src` and `packages/ui`; verify no visible references remain.

## 4. Verify (no identifiers broken)

- [x] 4.1 Confirm identifiers are untouched: `@apnacity/*` package names, k8s namespace, DB, email domains still read `apnacity`; verify by grep that these specific forms are unchanged.
- [x] 4.2 `pnpm -w typecheck` passes for all apps (imports still resolve to `@apnacity/*`); verify 0 errors.
- [x] 4.3 `pnpm --filter @apnacity/web build` and `--filter @apnacity/seller-portal build` and `--filter @apnacity/admin-portal build` compile; verify all succeed.

## 5. Documentation sync

- [x] 5.1 Update user-facing brand prose in `docs/` (brand name in narrative/headings) to "ApnaCee"; leave internal identifier references as `apnacity`; verify brand prose reads ApnaCee.
- [x] 5.2 Record the rebrand in `docs/TRACKING.md`, `docs/AI_PROGRESS.md`, and `docs/SELLER-REDESIGN.md`; verify entries exist.

## 6. Deploy

- [x] 6.1 Deploy the three portals to the homelab cluster via `deploy-dev.sh`; verify `http://192.168.2.224:30280` and `:30281/sell` serve "ApnaCee" and return HTTP 200.

## Workflow follow-up

- Run `openspec validate rebrand-apnacity-to-apnacee` before apply.
- Archive with `openspec archive rebrand-apnacity-to-apnacee` after deploy + verify.
