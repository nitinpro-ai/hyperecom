# Spec Delta

> **Reconciliation 2026-12-06:** unarchived planning artifact; actual implementation and known gaps are in `/Users/D073341/work/hyperecom/docs/HANDOFF.md`, routing in `docs/LIVE-STATUS.md`. Nested shop domains, path-only deferral, CITY_ADMIN scope and full completion claims below must not override verified state.


## Purpose

Defines how ApnaCee is reached publicly: the whole app under one domain by path, each
seller's storefront on its own shop subdomain, no ports or LAN addresses exposed to
users.

## ADDED Requirements

### Requirement: Single public domain, path-routed app
The system SHALL serve the entire application under one public domain, routing to the
correct app by URL path, with no port or LAN address exposed to users.

#### Scenario: Seller journey under the main domain by path
- **WHEN** a user opens `/sell`, `/seller/register`, or `/seller/login` on the main public domain
- **THEN** the corresponding seller page is served over HTTPS under that same domain
- **AND** no rendered link or redirect contains a `:3xxxx` port or a `192.168.*` address

#### Scenario: Main entry served at root
- **WHEN** a user opens the root of the main public domain
- **THEN** the main marketplace page is served

### Requirement: Per-shop storefront on a shop subdomain
The system SHALL make each seller's public storefront reachable at
`<shopslug>.apnacee.rudicooli.com`, rendering that shop based on the subdomain label.

#### Scenario: Shop subdomain renders its storefront
- **WHEN** a visitor opens `<slug>.apnacee.rudicooli.com` for an existing published shop
- **THEN** that shop's public storefront is served over HTTPS
- **AND** the shop shown corresponds to the subdomain label

#### Scenario: Reserved labels are not treated as shops
- **WHEN** a request arrives for a reserved label (e.g. `www`, `api`, `admin`) as a subdomain
- **THEN** the system does not attempt to render it as a shop storefront

### Requirement: Same-origin API access for the app
The system SHALL expose the API to the app under the same public domain (path `/api`),
and SHALL allow-list any genuinely cross-origin caller (such as a shop subdomain)
without using a wildcard origin while credentials are used.

#### Scenario: App calls API same-origin
- **WHEN** the app (served from the main domain) issues a browser request to `/api/*`
- **THEN** the request reaches the API as a same-origin request and succeeds when authenticated

#### Scenario: Shop subdomain cross-origin call is allow-listed
- **WHEN** a shop subdomain page makes a browser request to the API
- **THEN** the API returns an `Access-Control-Allow-Origin` matching that exact shop origin
- **AND** no wildcard origin is returned while credentials are in use

### Requirement: Clean cross-surface links
The system SHALL use relative paths for in-app navigation and public origins for
cross-surface links (e.g. a storefront link), never a port or LAN address.

#### Scenario: Storefront link uses the shop subdomain
- **WHEN** the app shows a link to a seller's public storefront
- **THEN** the link targets `<slug>.apnacee.rudicooli.com` over HTTPS, not a port or LAN address
