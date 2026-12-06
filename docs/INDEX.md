# 📚 ApnaCee — Master Documentation Index & Reference Map

> **Single Source of Truth for All Project Documentation.**
> Every architectural specification, operational guide, credential reference, build tracker, and module card in the `hyperecom` repository is indexed below.

---

## 1. Quick Access & Operations (Start Here)

**Read first:** [Developer/LLM handoff](HANDOFF.md) · [Live status](LIVE-STATUS.md) · [Agent instructions](../AGENTS.md).

| Document | Path | Description |
|---|---|---|
| **Site Access & Demo Credentials** | [`docs/ACCESS_AND_CREDENTIALS.md`](ACCESS_AND_CREDENTIALS.md) | **Live URLs (`:30280`, `:30281`, `:30282`, `:30400`), demo seller / customer / admin usernames+passwords, and step-by-step user + admin guides** |
| **Development Entry Point** | [`docs/START-HERE.md`](START-HERE.md) | Project onboarding guide, build sequence overview (Steps 0–18), and milestone roadmap |
| **Build & Module Progress Tracker** | [`docs/TRACKING.md`](TRACKING.md) | Detailed step-by-step completion log, test gates, and handoff tracker across all 32 modules |
| **Seller Auth, Studio & Storefront AI Progress** | [`docs/AI_PROGRESS.md`](AI_PROGRESS.md) | Root-cause analysis, architectural decisions, fixes, and live E2E results for Seller Registration & Auth (Phase 1), Seller Onboarding & Storefront Management (Phase 2), plus the dev-cluster deploy hardening & fast watch overlay |
| **Kubernetes Dev Cluster Guide** | [`infrastructure/CLUSTER.md`](../infrastructure/CLUSTER.md) | MicroK8s cluster topology (`192.168.2.107`), NodePorts, image build + `deploy-dev.sh`, the fast **dev overlay** (bind-mount + watch, no rebuild) and `dev-sync.sh`, and day-2 kubectl operations |
| **Local Development Setup** | [`DEVELOPMENT.md`](../DEVELOPMENT.md) | Toolchain prerequisites (Node, pnpm, Turborepo, Prisma) and local workspace commands |
| **Repository Overview** | [`README.md`](../README.md) | High-level project summary, monorepo directory layout, and tech stack |
| **Seller Portal Redesign (OpenSpec breakup)** | [`docs/SELLER-REDESIGN.md`](SELLER-REDESIGN.md) | **Single index of the seller-portal redesign** — the 4 sequenced OpenSpec changes, thesis, key decisions, status, and the mandatory doc-sync rule |

---

## 2. Master Architecture & Product Specifications

| Document | Path | Description |
|---|---|---|
| **Master Complete Build Guide** | [`docs/COMPLETE-BUILD-GUIDE.md`](COMPLETE-BUILD-GUIDE.md) | **The 32-Module Master Specification**: end-to-end workflows, SQL schemas, REST APIs, business rules, and Steps 0–18 |
| **Executive Build Plan** | [`docs/BUILD-PLAN.md`](BUILD-PLAN.md) | Condensed architecture overview, stack choices, key design decisions, and delivery phases |
| **UI/UX Wireframes** | [`docs/WIREFRAMES.md`](WIREFRAMES.md) | Screen layouts and user flows across Customer Web, Seller Studio Portal, Admin Console, and Mobile apps |

---

## 3. Detailed Reference Specifications (`docs/spec/00–12`)

| Spec # | Document | Path | Scope |
|---|---|---|---|
| **00** | **Spec Index & Decision Log** | [`docs/spec/00-README.md`](spec/00-README.md) | Index of all reference specs and architectural decision log (`D-001`–`D-016`) |
| **01** | **Vision & Business Model** | [`docs/spec/01-vision-and-business.md`](spec/01-vision-and-business.md) | City-first hyperlocal marketplace model, unit economics, and tenant isolation |
| **02** | **System Architecture** | [`docs/spec/02-architecture.md`](spec/02-architecture.md) | Modular monolith boundaries, outbox pattern, caching, and microservice extraction rules |
| **03** | **Data Model & ERD** | [`docs/spec/03-data-model.md`](spec/03-data-model.md) | PostgreSQL 16 + PostGIS + ltree + pg_trgm tables, constraints, and Row-Level Security (RLS) |
| **04** | **API Contract Standards** | [`docs/spec/04-api-contract.md`](spec/04-api-contract.md) | REST `/v1` conventions, error envelopes, idempotency keys, pagination, and OpenAPI client generation |
| **05** | **32-Module Catalogue** | [`docs/spec/05-module-catalogue.md`](spec/05-module-catalogue.md) | Ownership matrix, table boundaries, events, and dependencies for modules `M01`–`M32` |
| **06** | **State Machines** | [`docs/spec/06-state-machines.md`](spec/06-state-machines.md) | Formal state transitions for Seller KYC, Listings, Orders (`Order` / `SellerOrder`), Payments, and Returns |
| **07** | **Roadmap & Sprints** | [`docs/spec/07-roadmap-and-sprints.md`](spec/07-roadmap-and-sprints.md) | 40-week sprint breakdown and Bijnor pilot launch checklist |
| **08** | **Security & Compliance** | [`docs/spec/08-security-compliance.md`](spec/08-security-compliance.md) | JWT + refresh-token rotation/theft detection, RBAC, DPDP Act compliance, and GST/PAN rules |
| **09** | **NFRs & Operations** | [`docs/spec/09-nfr-and-ops.md`](spec/09-nfr-and-ops.md) | SLOs, observability (OpenTelemetry, Prometheus), backups, and disaster recovery |
| **10** | **Build Sequence** | [`docs/spec/10-build-sequence.md`](spec/00-README.md) | Detailed dependency order and verification gates for Steps 0–18 |
| **11** | **Appendix** | [`docs/spec/11-appendix.md`](spec/11-appendix.md) | Environment variables, external provider checklists, and glossary |
| **12** | **Module Build Cards** | [`docs/spec/12-module-build-cards.md`](spec/12-module-build-cards.md) | Standalone implementation prompts and acceptance criteria per module |

---

## 4. Feature & App Notes (`Mydocs/` & `docs/adr/` & `docs/legacy/`)

| Document | Path | Description |
|---|---|---|
| **Seller Portal & Onboarding Notes** | [`Mydocs/1-seller.MD`](../Mydocs/1-seller.MD) | Seller registration, authentication, onboarding, dashboard, and inventory checklist |
| **Mobile Apps Overview** | [`Mydocs/mobileapp/readme.MD`](../Mydocs/mobileapp/readme.MD) | Customer, Seller, and Rider mobile app notes |
| **ADR Template** | [`docs/adr/000-template.md`](adr/000-template.md) | Template for recording new Architecture Decision Records |
| **Legacy Concept Notes** | [`docs/legacy/concept.MD`](legacy/concept.MD) | Original business concept notes (historical reference, superseded by `COMPLETE-BUILD-GUIDE.md`) |
| **Legacy Implementation Notes** | [`docs/legacy/implimentation.MD`](legacy/implimentation.MD) | Original implementation sketch (historical reference) |

---

## 5. OpenSpec — Spec-Driven Design & Implementation

> **All seller-portal design and implementation goes through OpenSpec**, stored
> inside this repo under `openspec/`. Flow per change: `propose → design + specs →
> tasks → apply (code) → verify → archive`. Archiving merges the change's spec into
> `openspec/specs/` (durable source of truth) and moves the change to
> `openspec/changes/archive/`. CLI: `openspec list`, `openspec status --change <name>`.

### Seller Portal Redesign — 4 sequenced changes

| # | Change | Proposal | Design | Spec delta | Tasks |
|---|---|---|---|---|---|
| 1 | `seller-landing-and-signup` | [proposal.md](../openspec/changes/seller-landing-and-signup/proposal.md) | [design.md](../openspec/changes/seller-landing-and-signup/design.md) | [spec.md](../openspec/changes/seller-landing-and-signup/specs/seller-onboarding-landing/spec.md) | [tasks.md](../openspec/changes/seller-landing-and-signup/tasks.md) |
| 2 | `seller-registration-email-and-page` | [proposal.md](../openspec/changes/seller-registration-email-and-page/proposal.md) | _pending_ | _pending_ | _pending_ |
| 3 | `seller-admin-dashboard` | [proposal.md](../openspec/changes/seller-admin-dashboard/proposal.md) | _pending_ | _pending_ | _pending_ |
| 4 | `seller-inventory-products` | [proposal.md](../openspec/changes/seller-inventory-products/proposal.md) | _pending_ | _pending_ | _pending_ |
| 5 | `admin-console` | [proposal.md](../openspec/changes/admin-console/proposal.md) | — | — | ✅ **implemented** — see `docs/ACCESS_AND_CREDENTIALS.md` §2C + `apps/api/src/admin/admin.controller.ts` |

### OpenSpec locations (inside this repo)

| What | Path |
|---|---|
| **Breakup index (read this first)** | [`docs/SELLER-REDESIGN.md`](SELLER-REDESIGN.md) |
| OpenSpec config | [`openspec/config.yaml`](../openspec/config.yaml) |
| Active changes | [`openspec/changes/`](../openspec/changes/) |
| Durable specs (post-archive source of truth) | [`openspec/specs/`](../openspec/specs/) |
| Archived changes | `openspec/changes/archive/` |

## 6. Recovery, inputs and active implementation caveats

- [Bootstrap/disaster recovery](../infrastructure/bootstrap/DISASTER-RECOVERY.md)
- [Kubernetes operations](../infrastructure/kubernetes/README.md)
- [Seller input requirements](../imrovements/seller.md) — requirements, not a delivery report.
- [Current handoff](HANDOFF.md) — verified changes, pending gaps and dirty-tree caution.

Old build guides/log entries are historical or planned scope. OpenSpec active
changes are unarchived; missing tasks do not prove code is absent. Conversely,
a proposal's desired guarantee is not evidence it is implemented.

## Developer onboarding and safe publication

[CONTRIBUTING-HANDOFF.md](CONTRIBUTING-HANDOFF.md) describes setup, private credential storage, checks and publication requirements.

## Release and deployment operations

- [Credential protection and contributor setup](CONTRIBUTING-HANDOFF.md)
- [Deployment from main, private inputs, checks and rollback](DEPLOYMENT-HANDOFF.md)
