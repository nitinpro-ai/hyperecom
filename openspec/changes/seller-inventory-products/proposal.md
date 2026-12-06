# Proposal

## Why

The seller portal can only add products **one at a time** (`/products/new`); there is
no bulk import, no catalog match, and no bulk stock/price editing. A real shop with
dozens or hundreds of SKUs cannot onboard its catalog practically. This is the
hardest and most valuable part of the seller redesign — and the clearest place to be
"better than Amazon" for a local shopkeeper: keep a 2-minute guided single-add for the
long tail, and add bulk power for those who need it. This is the fourth small part:
"upload the inventory and products and so on".

## What Changes

- Keep and refine the **guided single-product add** (photo-first, ~2-min) for
  non-technical sellers, building on the existing `/products/new` flow.
- Add **bulk product upload** (CSV/spreadsheet) with validation, error reporting, and
  a review-before-publish step.
- Add **bulk inventory/stock management** (bulk stock + price edits) on top of the
  existing oversell-safe inventory engine.
- Add **catalog matching** (e.g. by GTIN) so a product can attach to an existing
  catalog entry instead of duplicating it.
- Preserve the tested, oversell-safe inventory reservation behavior; no regressions.

Out of scope: landing (Change 1), registration (Change 2), dashboard redesign
(Change 3). Customer-facing search/discovery changes are out of scope.

## Capabilities

### New Capabilities
- `seller-product-catalog`: How a seller creates products and listings — guided
  single add, bulk import, catalog matching, and the validation/publish rules.
- `seller-inventory`: How a seller views and edits stock and price in bulk, and the
  guarantees around stock accuracy (no oversell) during those edits.

### Modified Capabilities
<!-- None; current product/inventory behavior has no spec. Captured here as new
     capabilities. The existing oversell-safe reserve/release/consume behavior is
     preserved and will be stated as a guarantee in the new seller-inventory spec. -->

## Impact

- **Portal:** `apps/seller-portal/src/app/products/*` (bulk upload UI, grid/bulk edit),
  `/products/new` (refine guided add).
- **API:** `apps/api/src/catalog`, `listings`, `inventory`, `media` (bulk import
  endpoints, catalog match, bulk stock/price); must retain the oversell-safe
  conditional-update reservation path.
- **Data/format:** a defined CSV/spreadsheet schema for import.
- **Docs:** update `docs/AI_PROGRESS.md`, `docs/TRACKING.md`, `docs/START-HERE.md`,
  `README.md`, `docs/INDEX.md`, and the product sections of `Mydocs/1-seller.MD`.
- No breaking changes to existing single-add or inventory reservation behavior.
