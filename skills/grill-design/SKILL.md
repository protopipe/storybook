---
name: grill-design
description: Turn agreed Three Amigos behavior into reviewed system boundaries, arc42 updates and measurable verification before implementation.
---

# Grill Design

Start after Discovery has resolved blocking behavior questions. Use
[architecture governance](../architecture-docs-governance/SKILL.md).

1. Record story, examples, outcomes, constraints and open questions. Resolve
   blocking ambiguity with the Amigos before coding.
2. Read the ADR/arc42 indexes and affected chapters; consult relevant Noesis
   context. Identify decisions requiring a new ADR rather than silently changing
   an accepted one.
3. Describe affected components, ownership, interfaces and data flow, error and
   fallback behavior, configuration and observability. Distinguish the example
   frontend, reusable tooling, Storybook, provider mocks and external Composer.
4. Update the relevant arc42 chapters in the same feature branch. State measurable
   quality criteria, thresholds, workload and method. Proposed behavior remains
   proposed until implemented and verified.
5. Plan verification: functional Cucumber examples; targeted type/unit checks;
   Playwright for UI/visual contracts; and performance measurements appropriate
   to the affected operation. A load plan names endpoint/operation, representative
   data, concurrency, duration/sample count, environment, metric and pass/fail
   threshold. Include warm-up/repeats where useful. Agree on targets rather than
   copying illustrative numbers. Record a reviewed reason if a category does
   not apply; do not invent a meaningless measurement.
6. Review design and plan with all three Amigos before implementation. Return
   new business questions to Discovery. Reconcile arc42 when delivery changes
   the design.

Use [chapter 10](../../doc/arc42/10-quality-requirements.md) for quality targets
and the affected runtime/building-block chapters for the design. Determinism,
isolation, privacy and immutable references require their own assertions;
latency measurements cannot establish those properties.
