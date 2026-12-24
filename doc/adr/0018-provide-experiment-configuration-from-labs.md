# ADR 0018 — Provide experiment configuration from Labs

## Status

Proposed for implementation.

## Decision

Storybook Labs author and preview UX experiment configurations. A Lab exposes
an immutable revision in the existing Composer Experiment format and
references independently published artifact IDs. Configuration consumers
can retrieve it ahead of serving requests. Storybook stays outside the
production render path.

Composer owns consent, assignment, rule precedence and runtime replacement.
Labs are independent and carry no cross-Lab overlap rules. Independent
experiments targeting distinct component instances can apply to the same
Page request. Specific rules take precedence over generic rules in Composer.

## Consequences

This extends ADR 0008 and follows Composer ADRs 0004 and 0008. Composer
currently stops on its first assignment in the inspected implementation.
Concurrent application and override precedence require Composer verification.
Activation coordinated across instances is deferred.
