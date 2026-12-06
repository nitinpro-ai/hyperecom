# Spec Delta

## Purpose

Defines the public seller acquisition landing experience: how ApnaCity presents its
value proposition to prospective local-shop sellers, in their language, and funnels
them into registration through a single clear entry point.

## ADDED Requirements

### Requirement: Public seller landing page
The system SHALL provide a publicly accessible seller landing page that requires no
authentication and is distinct from the customer marketplace home.

#### Scenario: Unauthenticated visitor opens the landing page
- **WHEN** a visitor with no session opens the seller landing page URL
- **THEN** the page renders fully without requiring sign-in
- **AND** the page is identifiable as the seller ("Sell on ApnaCity") entry point, not the customer marketplace

#### Scenario: Page is reachable on a mobile viewport
- **WHEN** the landing page is opened on a mobile-width viewport
- **THEN** all content and the primary call-to-action are usable without horizontal scrolling

### Requirement: Seller value proposition content
The landing page SHALL communicate the core seller promises in plain, jargon-free
language suited to a non-technical local shopkeeper.

#### Scenario: Core promises are present
- **WHEN** the landing page renders
- **THEN** it states that listing is fast (about two minutes to list a product)
- **AND** it states that the seller gets their own shop page
- **AND** it states that the seller can reach nearby local customers
- **AND** it states the commission/fee terms transparently

### Requirement: Language toggle
The landing page SHALL let a visitor switch between Hindi and English, defaulting to a
single defined language on first load.

#### Scenario: Visitor switches language
- **WHEN** a visitor activates the language toggle
- **THEN** the landing page copy is shown in the selected language
- **AND** the primary call-to-action remains visible and functional after switching

### Requirement: Single primary call-to-action into registration
The landing page SHALL present exactly one primary call-to-action that routes the
visitor into the seller registration flow.

#### Scenario: Visitor starts selling
- **WHEN** a visitor activates the primary call-to-action
- **THEN** the system navigates the visitor to the seller registration flow

#### Scenario: Primary action is unambiguous
- **WHEN** the landing page renders
- **THEN** there is a single visually primary call-to-action for starting registration

### Requirement: Shop-page promise
The landing page SHALL communicate that completing registration results in the seller
getting their own public shop page, without implying features not yet available.

#### Scenario: Shop-page promise shown
- **WHEN** the landing page renders
- **THEN** it conveys that a public shop page is created for the seller as part of onboarding
