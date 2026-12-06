Every seller on ApnaCee must have their own storefront. Storefront creation must not be optional.

> **Current reconciliation (2026-12-06):** read [HANDOFF](../docs/HANDOFF.md) and [LIVE-STATUS](../docs/LIVE-STATUS.md) first. Older status tables, test counts, optional-shop flows, domains and scaffold instructions below are historical/planned, not current deployment instructions.

1. What is wrong with the current workflow?
There is a clear contradiction in your existing implementation:
Page	Current behaviour	Problem
2	Launch Your ApnaCee Storefront	Promises storefront creation
3	Business KYC	Collects business and brand information
4	Optional: Open City Storefront	Incorrectly treats storefront as optional
5	Open Your First City Storefront	Makes storefront creation mandatory again
6	Launch Your City Storefront	Requests shop information and generates a subdomain


The system already supports automatic storefront subdomain provisioning. We should preserve that functionality rather than introduce another storefront mechanism

2. Corrected business architecture
ApnaCee should have a central marketplace where customers can discover products across different sellers, while every seller also has their own independent storefront.
ApnaCee Marketplace
Discover products across local shops

Sharma Fashion
Clothing
Own storefront

Own products

Own inventory

Own branding


Gupta Grocery
Groceries
Own storefront

Own products

Own inventory

Own branding


City Electronics
Electronics
Own storefront

Own products

Own inventory

Own branding




Illustrative individual storefront URLssharmafashion.apnacee.com

guptagrocery.apnacee.com

cityelectronics.apnacee.com

Products should be available through both the individual storefront and the central marketplace, using the same underlying product and inventory records.
3. Corrected registration workflow
Considering that storefront creation is mandatory, I would recommend three continuous steps using your existing functionality.
Sell on ApnaCee


Step 1 of 3 – Create your account
Name, mobile, email and password

Step 2 of 3 – Business details
Legal business name, business type, PAN and GSTIN where applicable

Step 3 of 3 – Create your online shop
Shop name, operating city and optional description
Automatically create storefront

Automatically assign subdomain

Automatically configure inventory location



Seller Studio Dashboard
Add products · Manage shop · Preview storefront

Business verification can remain pending while the seller prepares their shop. Public selling must remain subject to mandatory verification.
4. Revised instructions for your LLM
Only four small tasks are necessary to correct the existing workflow initially.
Task 1 – Correct the entry point
Modify the "Sell on ApnaCee" button to directly open the existing seller registration page.

Keep the seller marketing page separately accessible.

Remove the Seller Studio sidebar during registration.

Do not change existing backend functionality.




Task 2 – Make registration continuous
Modify the existing seller registration wizard to follow three continuous steps:

Step 1: Create your seller account.
Step 2: Business details.
Step 3: Create your online shop.

After completing business details, automatically navigate to Step 3.

Remove the intermediate "Seller Account Ready" confirmation screen and the choice between entering Seller Studio and opening a storefront.

Do not ask sellers to enter previously provided information again.

Reuse existing forms and backend functionality.




Task 3 – Make storefront creation mandatory
Every ApnaCee seller must have their own storefront.

Make the existing City Storefront creation functionality a mandatory part of seller registration.

Reuse the existing automatic subdomain generation, storefront provisioning, city association and inventory location configuration.

Prefill the storefront name from the business display name and allow the seller to modify it.

Automatically handle domain and SSL configuration without exposing technical complexity.

After successful storefront creation, redirect directly to Seller Studio.

Prevent duplicate storefront creation. Keep unapproved storefronts in draft status until mandatory verification requirements are satisfied.




Task 4 – Correct the Seller Studio dashboard
Simplify the Seller Studio dashboard for newly registered sellers.

Remove the "Open Onboarding Wizard" button.

Since storefront creation is already completed during registration, display:
- Welcome message with shop name.
- Storefront URL and publication status.
- Add your first product button.
- Preview my shop button.
- Manage my shop button.
- Pending business verification, if applicable.
Hide unnecessary empty sales statistics for newly registered sellers.

Preserve the existing operational dashboard for established sellers.

Ensure returning sellers resume any incomplete registration step without creating duplicate storefronts.




My recommendation is to retain your existing three-step registration wizard. The problem is not the three steps themselves; it is the unnecessary screens, contradictory decisions and circular navigation between them.

There is no need to rebuild the architecture for this correction. I have reviewed the complete document, but not the source code, so your LLM should reuse the existing implementation wherever possible.
