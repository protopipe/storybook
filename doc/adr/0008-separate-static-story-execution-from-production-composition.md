# ADR 0008: Separate Static Story Execution from Production Composition

## Status

Accepted in the architecture session; implementation pending.

## Context

Storybook must support frontend/UX review and local development without a live
backend. Static publication, including GitHub Pages, is valuable. Composer
already defines rendering, namespaces and experiments, while browser messaging
is only partially implemented. Build optimization does not justify coupling
production Composer to Storybook authoring or creating incompatible semantics.

## Decision

Separate component build tooling, Storybook scenario/Lab execution, and production
composition. Static stories use compatible browser adapters and explicit mock
providers; they do not require a running Composer. Check compatibility against
a dedicated Composer environment isolated from production. Preserve component
ABI, namespace and event semantics across hosts.

Keep Lab identity, persistence, revisions, deeplinks, simulation and navigation
in the Storybook bounded context. Composer receives only its ordinary Page,
Experiment and assignment concepts. Pin shared Lab links to immutable review
inputs while retained; cleaned-up inputs produce an explicit unavailable view.

Components communicate through explicit events. Storybook scenarios may compose
component states and model larger consumer expectations. Actual backend providers
remain responsible for authoritative business state and contract verification.

## Consequences

Static playback is possible, but shared Lab authoring requires a publication
workflow or persistence API. Browser adapters require compatibility tests rather
than assuming API similarity is sufficient. Component builds must preserve
replaceable artifact boundaries. No library, registry, contract-testing product,
event SDK signature, tick scheduler or virtual DOM is selected by this decision.

See [system context](../arc42/03-context.md),
[contracts and ABI](../arc42/08-cross-cutting-concepts.md), and
[verification](../arc42/10-quality-requirements.md).
