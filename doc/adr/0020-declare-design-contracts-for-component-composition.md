# ADR 0020 — Declare design contracts for component composition

## Status

Proposed. This record consolidates the agreed discovery decisions for architecture review.

## Context

A component can satisfy its design guarantees in isolation and fail when a
parent changes its layout or another component intercepts input. ADR 0010
established executable visual checks for Cockpit. Reuse across compositions
requires guarantees that travel with their owning artifacts and have the same
meaning across rendering technologies.

[Noesis M-020](https://github.com/protopipe/noesis/blob/main/doc/07_mechanics/approved/M-020_no-experiment_without_stable-invariants.md)
requires explicit stable invariants and their preservation across composition.
The [Noesis glossary](https://github.com/protopipe/noesis/blob/main/doc/02_language/glossary.md)
defines the shared vocabulary. The [Grill record](../grill/design-contract-dsl.md)
and [acceptance draft](../features/design-contract-dsl.md) provide examples and
decision history.

## Decision

### Ownership and build scope

A design contract is an optional, immutable declaration of design and UX
guarantees on a versioned artifact. Components can express other kinds of
invariants in their own formats. A design-only component uses normal versioning,
dependencies and publication. Its build validates references without rendering.

The publisher validates syntax and static references in its own contract,
including blocks that a consumer may never select. Each integration build
checks all applicable design invariants for each rendered instance, including
descendants reached through components with no design contract. A parent may
add its own requirements within its composition subtree. An inherited
assertion keeps the scope of its declaring instance. It can observe how
surrounding content affects an in-scope object, such as whether it receives
pointer input. External objects remain outside the assertion's addressable
scope. Ordinary framework tests remain independent.

The composition selects usage contexts and scenarios. Each instance resolves
its own named scenario and test data. The `when` block selects by scenario name. A context supplies the viewport and tags.
A tag applies to every selected context carrying it. Valid checks with no
matching selected context are untested. Invalid static references are
publisher errors. Required rendered targets are resolved during execution.

An experiment selects an explicit substitute artifact with its own guarantees.
The original artifact retains its guarantees wherever it is selected. Parent
requirements and guarantees of unchanged descendants apply to both selections.

### Language and reuse

Use a compact, declarative language with one primary design per file and nested
blocks. Indentation defines scope. Use spaces and recommend two per level.
Keywords are case-insensitive and object names are quoted and case-sensitive.
Quantifiers express cardinality and group properties. Universal checks over
empty selections succeed. Existence requirements are explicit.

Use `follows` for selective reuse of named rulesets. A declaration by itself
creates no obligation. References inside a ruleset resolve in its declaring
design and its assertions run where applied. Available designs and rulesets
are referenceable. Organizations govern access to artifacts outside the DSL.

Use `is similar to` for whole-design comparisons. Multiple templates may
contribute requirements. All applicable assertions must hold together.
A contradiction prevents contract resolution. Write each edit as an inline
`except` statement under its object and condition path. An optional
`in "Ruleset" of "Design"` qualifier selects a source. Use `instead of`
to guard a replacement and `except without` to omit an assertion or
ruleset contribution. Resolve exceptions against the template
before rendering. Reject missing or ambiguous matches and replacements blocked
by remaining requirements. Exceptions affect only the variant's comparison.

### Observation and diagnostics

Checks observe the prepared view without side effects. `at top`, `at bottom`
and `at "object"` request explicit scroll positions. A named target must resolve
exactly once. The initial viewport defines the fold. The current viewport
defines containment. `visible` means full visibility and `partially visible`
covers clipping. `clickable` requires an enabled control that can receive
pointer input across its entire intended interaction area at the current
position. Continuous scrolling checks belong in independent framework tests.

Visual grouping uses positive overlap on the grouping axis and requires unique
membership. Row grouping fails when two selected objects' layout bounds
intersect in positive area. Selection within a group follows visual reading order. Geometric
equality defaults to a 0.5 px tolerance, overridable with `within`. Minimum
requirements keep their literal threshold.

Report a failed assertion in domain language and identify the affected instance.
The browser adapter supplies a unique CSS selector as diagnostic metadata.
Future Storybook links should reproduce the retained revision, scenario,
context and scroll position using the configured Storybook base URL.

### Adapter conformance

Publish a language-independent formal grammar for adapters and editor plugins.
Each adapter may implement the full translation in its own language. Protopipe
defines the behavior through a versioned Cucumber conformance suite. An adapter
must pass the complete suite for its target version. Missing support for any
applicable assertion fails the build. A weaker approximation cannot satisfy
an assertion. ADR 0010 remains the decision for Cockpit's existing browser
tests. This ADR defines the portable design-contract model.

## Consequences

Integration failures identify contracts where they are actually used. Stable
guarantees remain attributable to their owners. Contract authors can add a
small number of high-value checks and turn observed regressions into focused
requirements. Changes to referenced rulesets can break dependent contracts
during a dependency update.

Independent adapters can serve different ecosystems. Each must reproduce the
same scope, measurement and error semantics. An integration checks only its
declared scenario and context coverage and explicit scroll views.

The [grammar draft](../spec/design-contract-dsl.md) maps the proposed EBNF
to the current Gherkin examples and records syntax choices for review.
Executable conformance, diagnostic replay and measured performance targets
remain design and delivery work.
