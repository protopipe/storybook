# Architecture Documentation

These chapters document the architecture-session agreements, current code
observations and remaining design choices separately. Target behavior is not
an implementation claim.

1. [Introduction and goals](01-introduction.md)
2. [Constraints](02-constraints.md)
3. [System context and responsibilities](03-context.md)
4. [Solution strategy](04-solution-strategy.md)
5. [Building blocks](05-building-blocks.md)
6. [Runtime flows](06-runtime-view.md)
7. [Deployment and build boundaries](07-deployment-view.md)
8. [Contracts and template ABI](08-cross-cutting-concepts.md)
10. [Quality requirements and verification](10-quality-requirements.md)

The numbering follows arc42. Chapter 9 is represented by the
[ADR index](../adr/README.md); remaining arc42 chapters can be added as needed.
[ADR 0008](../adr/0008-separate-static-story-execution-from-production-composition.md)
records static story execution and the boundary to production composition.

## Current implementation

- Cockpit now exports a pure whole-page RFA, validated mock states and a
  consumer data-contract candidate. It is not a completed story/event runtime.
- `services/storybook` contains the TypeScript catalog and authoring service. The Rust scaffold has been removed.
- Composer has real rendering and an initial Message Bridge publishing path;
  complete browser messaging and response delivery are not implemented.
- See [implementation evidence](08-cross-cutting-concepts.md#85-historical-implementation-evidence)
  and the [renderer analysis](../rendering-boundary-analysis.md).

## Proposed design contract architecture

[ADR 0020](../adr/0020-declare-design-contracts-for-component-composition.md)
records the target design contract model, including transitive checks and
the Playwright reference adapter. Chapters 1, 4, 8 and 10 describe its implications.

## Remaining design choices

Artifact discovery/registration protocol, reusable ABI package ownership, exact
scenario/event schemas, contract tooling, Lab storage/publication and retention,
experiment conflict handling and default synchronization remain open.

Chapter 1's original broad target description remains for later refinement.
Chapter 2 still contains inherited constraints requiring review: GitLab wording
versus actual GitHub Actions, and licensing intent versus the current license.

Canonical reference: [Noesis](https://github.com/protopipe/noesis).


## Implemented catalog/authoring increment

[ADR 0011](../adr/0011-separate-example-tooling-and-storybook-authoring.md)
separates the example consumer, shared compiler and Storybook service. The
catalog discovers the example's built manifest; stories and single-Page Labs
can be authored and shared as immutable revisions. The root test layout now
separates framework/Storybook checks from component-owned tests. Advanced
registry, IFA and arbitrary component-substitution capabilities remain open.
