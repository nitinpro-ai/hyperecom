# Seller Registration and Authentication

> **Current reconciliation (2026-12-06):** read [HANDOFF](../docs/HANDOFF.md) and [LIVE-STATUS](../docs/LIVE-STATUS.md) first. Older status tables, test counts, optional-shop flows, domains and scaffold instructions below are historical/planned, not current deployment instructions.

- **Registration**: Process for sellers to sign up.
- **Login**: Secure authentication for seller accounts.
- **Validation**: Ensure data integrity during registration and login.
- **Database Records**: Store and manage seller information.
- **Error Handling**: Manage and display errors effectively.

---

## Seller Onboarding and Storefront

- **Business Profile**: Set up seller's business details.
- **Storefront Creation**: Build and customize the storefront.
- **URL Routing**: Assign unique URLs for each storefront.
- **Ownership**: Ensure proper ownership and access control.

        HyperCom — Phase 2: Seller Onboarding & Storefront

        Act as a Senior Software Architect, Full-Stack Developer, UI/UX Designer, Security Engineer, and QA Engineer.

        Objective: Build a complete, reliable, scalable, production-ready, and user-friendly seller onboarding and storefront management experience.

        Tasks

        Architecture: Inspect existing seller, business profile, storefront, database, API, and routing implementations. Identify and resolve root causes of existing issues.

        Seller Onboarding: Implement a smooth, step-by-step onboarding process covering business details, contact information, address, branding, and required settings. Support saving progress and resuming later.

        Storefront Creation: Enable sellers to create, configure, edit, and manage their storefronts without errors. Ensure correct database relationships and prevent duplicate or orphaned storefronts.

        URL & Routing: Implement reliable storefront URLs, unique slugs, routing, and collision handling. Support the existing subdomain architecture where applicable, without breaking current routes.

        Ownership & Security: Enforce seller/storefront ownership, role-based permissions, secure APIs, server-side validation, and data isolation. Sellers must never access or modify another seller's storefront.

        UI/UX: Design a modern, professional, mobile-first onboarding wizard and storefront management interface. Include clear navigation, progress indicators, image/logo uploads, branding previews, helpful validation, loading states, and meaningful error messages.

        Integration: Ensure seamless integration between registration, authentication, seller profiles, storefronts, APIs, database, and storage. Preserve existing working Phase 1 functionality.

        Engineering: Choose the best architecture for reliability, security, scalability, performance, and maintainability. Refactor or redesign wherever justified.

        Mandatory Testing

        Test onboarding completion, partial saves, and resume functionality.

        Verify business profile creation, editing, and persistence.

        Test storefront creation, updates, URL generation, routing, and uniqueness.

        Verify logo/banner uploads and branding persistence.

        Test seller ownership, unauthorized access, and cross-seller isolation.

        Test invalid inputs, duplicate storefronts, API failures, and database rollback.

        Execute unit, API/integration, and end-to-end tests.

        Verify UI workflows on desktop and mobile.

        Run builds and relevant database migrations.

        Fix failures and rerun tests. Never report unexecuted tests as passed.

        Execution Rules

        Focus on seller onboarding, business profiles, and storefront management.

        Reuse existing architecture where appropriate; improve it when necessary.

        Prioritize engineering quality and user experience over minimizing code changes.

        Optimize tokens through targeted inspection, concise output, and avoiding repeated analysis.

        Read and update docs/AI_PROGRESS.md to preserve context across sessions.

        Do not break Phase 1 registration and authentication.

        Preserve existing data; no destructive production changes without approval.

        Do not implement product management or unrelated marketplace features in this phase.

        Completion

        Do not stop at analysis. Implement, integrate, and test the complete seller onboarding-to-storefront workflow.

        Acceptance criteria: A registered seller can log in, complete their business profile, create a storefront, configure branding, access its public URL, edit settings, and manage only their own storefront without errors.

        Provide a concise report: root causes, improvements, modified files, test results, blockers, and PASS/FAIL status.

        Start implementation now.

---

## Seller Dashboard

- **Navigation**: Intuitive navigation for sellers.
- **Seller Settings**: Manage account and storefront settings.
- **Statistics**: Display sales and performance metrics.
- **Responsive Interface**: Ensure usability across devices.

---

## Product and Inventory Management

- **Product Uploads**: Add and manage product listings.
- **Images**: Upload and manage product images.
- **Categories**: Organize products into categories.
- **Pricing**: Set and update product prices.
- **Stock**: Track and manage inventory levels.
- **Publishing**: Publish products to the storefront.

---

## End-to-End Testing

- **Verification**: Test the complete seller journey (`apps/api/src/auth/seller-auth.integration.spec.ts` + live cluster E2E).
- **Issue Resolution**: Identify and fix any remaining issues in seller registration and authentication.
- **References**:
  - Live URLs & Demo Credentials: [`../docs/ACCESS_AND_CREDENTIALS.md`](../docs/ACCESS_AND_CREDENTIALS.md)
  - Master Documentation Index: [`../docs/INDEX.md`](../docs/INDEX.md)
  - AI Implementation & Test Log: [`../docs/AI_PROGRESS.md`](../docs/AI_PROGRESS.md)
