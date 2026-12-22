---
name: grill-delivery
description: Deliver agreed examples incrementally, obtain independent Sol review and verify quality targets before publication.
---

# Grill Delivery

Require the agreed feature, design/arc42 updates, quality targets and verification
plan. Use [TypeScript verification](../typescript-verification/SKILL.md) for the
actual repository commands. No Cargo or Composer-local container assumptions.

## Luna: one example at a time

1. Choose the easiest independent example. Reuse steps and add missing bindings.
   Tag only the example under development as `@WIP`; select the WIP profile and
   feature explicitly. Check counts and skips so that the intended example ran.
2. Record the expected failing assertion. Undefined bindings or environment
   failures are not evidence of missing product behavior. If the behavior is
   already green, inspect assertions and retain the regression case; do not
   break working code merely to manufacture red.
3. Implement the smallest valid change. A simple initial implementation can be
   generalized through a contrasting example. Never bypass validation or
   hard-code test identities. Remove temporary production fakes before review.
4. Repeat for all examples. Remove WIP tags from completed behavior, run the
   normal non-WIP suite and inspect counts. Every agreed example must execute
   and pass before the feature is called green.

## Sol: independent review

Supply the diff/revision, rules, design, concrete next examples and test evidence.
Review behavioral coverage, ownership, contracts, error paths, coupling and
maintainability. Favor short intention-revealing methods, one abstraction level,
cohesive responsibilities and simple message interactions. Inspect cyclomatic
complexity/nesting and reduce branches where useful; avoid speculative layers.

Sol returns file/line/risk and the smallest useful fix, or explicit approval of
the reviewed revision. Luna addresses findings one at a time and reruns affected
checks. Sol reviews the updated diff. Repeat until approval; return conflicting
requirements to the Amigos. Do not substitute self-review for independent review.

## Verify and hand back to Astra

Execute the agreed quality/performance checks using the common Compose profiles
when available. Storybook's k6 smoke test covers catalog reads, not every feature;
add focused workloads for different paths or thresholds. Use Playwright for UI
and visual criteria, and Cucumber for the agreed acceptance behavior.

Record environment, revision, workload, command, thresholds and actual results.
If a check fails, return the evidence for correction and repeat affected review
and measurements. If a runtime/capability is unavailable, keep that check open
and state the limitation. Finish with reconciled arc42 and an evidence summary
for Astra. Publication follows the session scope; merging belongs to maintainers.
