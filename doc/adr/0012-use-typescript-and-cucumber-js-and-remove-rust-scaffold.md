# ADR 0012: Use TypeScript and Cucumber.js; Remove the Rust Scaffold

## Status

Accepted by explicit user direction.

## Context

The active Storybook and tooling implementation uses the Node/browser ecosystem.
The user chose TypeScript rather than plain JavaScript and authorized removing
the unrelated Rust scaffold. The existing Rust Cucumber runner only tested the
scaffold and did not express the new Storybook acceptance scenarios.

## Decision

Develop maintained application, tooling, browser code, configuration and tests
in TypeScript with strict type checking. Use `tsx` for Node development/test
execution and `tsc` to compile the Storybook browser entrypoint. Transpile the
browser ABI during the example build. Generated browser/RFA JavaScript remains
the deployment format, not a second authored source tree.

Use a pinned Cucumber.js runner with typed Worlds, hooks and steps under root
`tests/bdd`. Preserve Gherkin as the acceptance specification format. API scenarios
exercise the real isolated service; browser scenarios use Playwright. Keep
specialized Node and visual-contract suites in their documented roles.

Remove the Rust example, Cargo BDD runner and their WireMock-only demo wiring.
Retarget the read-only k6 smoke test to the Storybook catalog. Update Compose,
CI and release packaging for the TypeScript workspace. Keep Composer's external
rendering/event contracts independent of this repository's implementation language.

## Superseded scope

- ADR-0004's local Rust example adoption is superseded.
- ADR-0005's WireMock scaffold demo wiring is removed. Future real HTTP dependency
  tests can still choose an explicit test double when there is an actual dependency.
- ADR-0006's Cucumber acceptance-testing direction is retained; the runner is now
  Cucumber.js with TypeScript rather than Rust.
- ADR-0011's temporary preservation of a separate Rust example is superseded.

Historical ADR text is retained as the decision record, not rewritten.

## Consequences

The active workspace needs Node tooling and a browser for browser scenarios,
not a Rust toolchain. `npm run typecheck` runs with strict mode. API/data schemas
still validate runtime inputs; TypeScript is not a replacement for those checks.

TypeScript 5.9 is pinned because this build uses its JavaScript compiler API to
emit the ABI shim; changing compiler major versions requires checking that API.
Cucumber and Playwright reports are generated artifacts. Container/k6 execution
must be checked separately where those runtimes are available.
