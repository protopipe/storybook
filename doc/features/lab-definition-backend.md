# Backend Lab definition contract

Status: Discovery draft; proposed examples, no executable bindings or implementation claim.

Terminology assumption: the user's “Land DSL” means “Lab DSL/ABI”; confirmation
is pending. DSL serialization and a separate ABI are not yet selected technologies.

As a frontend developer, I want to define and validate Lab experiments through a
backend contract so that a future GUI can use the same capabilities.

Existing baseline: immutable Lab revisions, shared persistence, direct activation,
per-browser selection, banner, leave action and explicit unavailable snapshots.
Current Labs select one pre-rendered Page state and record one data override.
This feature extends that limited model; it must preserve existing behavior.

```gherkin
Feature: Define component substitution Labs without a GUI
  Rule: Lab configuration stays within Storybook's bounded context
    Example: Define a card substitution
      Given a Lab selects a concrete alternative strategy-card artifact for a Page slot
      When its definition is validated and resolved
      Then the effective selection identifies that artifact and its version
      And the Composer-facing configuration uses ordinary experiments and assignment concepts
      And no Lab-specific concept is required in Composer

  Rule: Lab resolution follows the shared Composer substitution semantics
    Example: Replace one indexed card
      Given a Page contains multiple strategy-card inclusions
      When a Lab targets one indexed inclusion using the supported Composer namespace syntax
      Then only the selected inclusion uses the alternative artifact
      And its associated resources match the effective artifact selection
      And no install-time namespace rewriting is required

  Rule: Saved review definitions retain their concrete selections
    Example: Save another Lab revision
      Given a saved Lab revision selects strategy-card version "1.0.0"
      When a new revision selects version "2.0.0"
      Then the original revision still selects version "1.0.0" while retained
```

Blocking scope question: does the first increment save/read/validate/resolve
Lab definitions only, or also activate them against a running Composer?
Further Design work: multiple experiments, conflicts, validation diagnostics,
shared semantic conformance checks and unavailable artifact handling.
No GUI, production rollout engine or generic JSONPath interpreter is included.

Completion proposal: submit a definition without a GUI, resolve an indexed
replacement reproducibly and expose ordinary Composer-compatible configuration.
Mock playback is not evidence of real Composer integration.
