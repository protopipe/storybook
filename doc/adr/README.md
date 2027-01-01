# Architecture Decision Records

ADRs make project decisions visible, reviewable, and revisable.

This scaffold uses ADRs to keep technology adoption explicit and aligned with the Noesis mechanic `M-001 explicit technology decisions over implicit defaults`.

## Status Values

- Proposed
- Accepted
- Superseded
- Deprecated


## Storybook decisions

- [0008: Separate static story execution from production composition](0008-separate-static-story-execution-from-production-composition.md) — accepted direction; implementation pending.

- [0009: Pure Cockpit page RFA and rendering data contract](0009-build-cockpit-as-a-pure-page-rfa-with-a-rendering-data-contract.md) — first implemented rendering slice; runtime embedding is superseded as the target architecture by ADR 0015.

- [0010: Playwright browser and visual contract tests](0010-use-playwright-for-browser-and-visual-contract-tests.md) — browser tests and explicit layout invariants.

- [0011: Separate example, tooling and Storybook authoring](0011-separate-example-tooling-and-storybook-authoring.md) — manifest discovery and persistent revision-based authoring.

- [0012: TypeScript, Cucumber.js and removal of the Rust scaffold](0012-use-typescript-and-cucumber-js-and-remove-rust-scaffold.md) — supersedes local Rust demo wiring while retaining Gherkin acceptance specifications.


ADR 0012 supersedes the local Rust example decision in ADR 0004 and removes the
ADR 0005 WireMock demo wiring. ADR 0006's Cucumber direction remains, implemented
with Cucumber.js/TypeScript. Earlier ADRs remain historical records.

- [0013: Component packages and static artifact repositories](0013-package-components-and-generate-static-artifact-repositories.md) — complete Cockpit bundle and offline YAML-indexed repository generation.

- [0014: Separate CDN root for static resources](0014-expose-static-resources-in-a-separate-cdn-root.md) — versioned direct URLs alongside component archives and retained Pages publication.

- [0015: Compile RFAs to a framework-neutral rendering ABI](0015-compile-rfas-to-a-framework-neutral-rendering-abi.md) — source frameworks remain build-time concerns; component inclusion uses the shared ABI. Supersedes ADR 0009's runtime-embedding decision for the Cockpit compiler.

## Proposed decisions

- [0016: Publish immutable component RFAs independently](0016-publish-immutable-component-rfas.md)
- [0017: Address CDN resources by asset type and component ID](0017-address-cdn-resources-by-component-id.md)
- [0018: Provide experiment configuration from Labs](0018-provide-experiment-configuration-from-labs.md)
- [0019: Track and prune published artifact versions](0019-track-and-prune-artifact-versions.md)
- [0020: Declare design contracts for component composition](0020-declare-design-contracts-for-component-composition.md)
