# Frontend tooling and Storybook feature drafts

These are Discovery drafts, not executable acceptance features or delivery claims.
Each contains proposed Rules/examples and unresolved Design or product questions.
Promote one agreed draft at a time to its own feature branch and executable file
under `tests/bdd/features/`, following the Grill workflow.

| Draft | Main boundary | Depends on |
| --- | --- | --- |
| [Design contract DSL](design-contract-dsl.md) | Instance scope, comparisons, contexts and scenarios | Component and composition contracts |
| [Component build and aggregation](component-artifact-build-and-aggregation.md) | Prepared packages and final Page assembly | Shared artifact/include contract |
| [Atomic rendering and Cockpit extraction](atomic-rendering-and-cockpit-modularization.md) | All five rendering levels and a reference application | Component build contract |
| [GitHub Pages artifact repository](github-pages-artifact-repository.md) | Static publication and retrieval | Versioned component packages |
| [Lab definition backend](lab-definition-backend.md) | GUI-independent definition and resolution | Artifact identities and Composer semantics |

Suggested delivery order: agree the package/include contract, build the first
component slice and modular Cockpit, then repository consumption and expanded
Lab definitions. Repository and Lab discovery can proceed independently.

[Compatibility verification and staged rollout](../arc42/10-quality-requirements.md#108-compatibility-verification-and-staged-experiment-rollout)
applies across these features. Automatic default-build checks, manual Lab review
and developer-first Composer rollout are separate verification stages.

The Three Amigos reviewed the scope split. Detailed feature discovery and Design
are still required; their review is not approval of every example or API choice.
