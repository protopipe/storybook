# ADR 0010: Use Playwright for Browser and Visual Contract Tests

## Status

Accepted for the Cockpit frontend testing slice, following the user's explicit
selection of Playwright.

## Context

Inherited ADR-0005, ADR-0006 and ADR-0007 cover WireMock, Cucumber blackbox
acceptance tests and k6 load feedback. None selects a frontend browser or layout
assertion tool. No prior Playwright or Galen selection was found in the inspected
Storybook, Scaffold or Composer ADRs.

Noesis mechanic M-020, “No experiment without stable invariants”, requires that
composition must not silently weaken preserved constraints. Its non-canonical
implementation notes explicitly list Playwright-based invariant validation and
executable layout constraints, but do not mandate a tool.

## Decision

Use the repository-pinned `@playwright/test` runner for frontend browser tests.
Use the matching version of the official Playwright container for the common
Compose local/CI entrypoint. Start a fresh static test server and build the
artifact under test; do not attach to an unrelated existing preview server.

Keep these responsibilities distinct:

- Node tests: rendering/data contract, deterministic execution and export checks.
- Playwright: real browser loading, navigation, browser ABI and visual invariants.
- Cucumber: cross-service blackbox acceptance behavior.
- WireMock: deterministic HTTP service test doubles.
- k6: load feedback.

Start with explicit measurable layout contracts, stored with the component in
`contracts/cockpit-visual.contract.json` and exported with build outputs. The
first contract covers horizontal overflow, containment, minimum card padding,
minimum title font size, responsive sidebar placement and preview link targets.
Run all three existing states on desktop and mobile. Include a negative check
that demonstrates an ancestor CSS override is detected as a contract violation.

Screenshots and traces provide review/debug evidence. This first increment does
not introduce approved pixel baselines or claim full automatic inheritance of
constraints across arbitrary component compositions. Such checks may extend
this approach but must not silently change established invariants.

## Consequences

Visual guarantees become versioned, executable requirements rather than a
manual screenshot impression. Semantic/geometry assertions can survive benign
rendering differences while still catching relevant layout failures.

Browser packages and container versions must stay aligned. Local users can
install the pinned Chromium or explicitly select a system executable. Reports
and screenshots are generated artifacts, not application resources. CI uploads
reports without introducing a second test orchestration path.

Galen is not introduced; the existing tools retain their documented roles.
See [quality requirements](../arc42/10-quality-requirements.md) and
[Noesis M-020](https://github.com/protopipe/noesis/blob/main/doc/07_mechanics/approved/M-020_no-experiment_without_stable-invariants.md).
