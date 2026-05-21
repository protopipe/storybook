# 05 Runtime View

This chapter describes how Storybook behaves at runtime when components,
stories, contexts, constraints, experiments, and generated artifacts are used.

The focus is still the Storybook validation runtime, not the productive
Composer runtime. Composer, backend services, and contract repositories appear
only as downstream systems.

![Storybook runtime view](../plantuml/out/storybook-runtime-view.svg)

## 5.1 Component Inspection

Component inspection is the simplest runtime scenario.

Flow:

1. A frontend developer opens a component in Storybook.
2. The Component Catalog / Sandbox renders the component with a selected
   context.
3. The Context Registry provides mock data, state, and variant information.
4. The Constraint Validator checks relevant component constraints.
5. Storybook displays the component preview together with validation status.

Purpose:

- inspect components in isolation;
- verify states and edge cases;
- make atomic design levels reviewable;
- detect visual constraint problems early.

Important boundary:

This scenario does not validate a complete user flow. It validates the
component and its context.

## 5.2 Story Execution

Story execution validates interaction behavior.

Flow:

1. UX, product, frontend, or test participants open an interactive story.
2. The Story Runtime loads the start context.
3. The initial page state is rendered.
4. A user interaction triggers an action.
5. The Action Model resolves the expected context transition.
6. The target context is rendered.
7. Expected events and UI states are made visible.
8. Constraints are checked on the composed UI.

Purpose:

- validate frontend behavior before backend integration;
- make user flows reviewable;
- document actions and context transitions;
- expose expected events and backend needs.

Invariant:

If a story changes state, the action, source context, and target context must
be explicit.

## 5.3 Experiment Variant Validation

Experiment variant validation checks whether an experimental change remains
explicit and bounded.

Flow:

1. A user selects or opens an experiment variant in Storybook.
2. The Experiment Resolver loads the base context.
3. It applies explicit overrides or substitutions.
4. The Story Runtime renders the resulting variant.
5. The Constraint Validator checks preserved invariants.
6. Storybook displays the variant together with validation status.

Supported override concepts:

- composition-scoped artifact overrides;
- global artifact overrides;
- page or context data overrides;
- RFA or IFA overrides.

Purpose:

- avoid hidden CSS or prop-based experiment drift;
- keep RFAs and IFAs free from variant-specific branching where possible;
- make control and variant structurally comparable;
- validate runtime-oriented experiment configuration before runtime rollout.

Important boundary:

Storybook validates whether the variant is structurally valid and comparable.
It does not perform statistical experiment evaluation.

## 5.4 Contract Candidate Derivation

Contract candidate derivation turns validated frontend behavior into backend
expectations.

Flow:

1. A story has been rendered and validated.
2. Actions, expected events, contexts, and data needs are inspected.
3. The Contract Deriver creates backend contract candidates.
4. The candidates are stored in the Artifact Repository.
5. Backend teams review, challenge, and refine the candidates.

Purpose:

- shift backend contract discovery left;
- make backend expectations traceable to executable stories;
- reduce late frontend/backend integration surprises.

Important boundary:

A derived contract candidate is not automatically the final backend contract.
Domain validation, security, error behavior, authorization, and lifecycle rules
remain backend responsibilities.

## 5.5 Artifact Publication

Validated Storybook artifacts may be stored or published for downstream use.
Publication should be staged and environment-aware.

Potential outputs:

- validated stories;
- validated contexts;
- constraint validation results;
- experiment variant definitions;
- backend contract candidates;
- RFA and IFA artifact candidates;
- deployable page candidates.

Downstream consumers:

- backend contract repositories;
- contract compatibility gates;
- Composer;
- Frontend Operator;
- CI/CD pipelines;
- documentation and AI-assisted workflows.

Publication stages:

1. Draft artifacts are created from component repositories, contexts, and
   stories.
2. Storybook validates rendering, transitions, constraints, and experiment
   substitutions.
3. Contract candidates are published or synchronized as consumer contracts.
4. Backend providers verify those contracts.
5. A compatibility gate checks whether the target environment contains
   provider versions that satisfy all required contracts.
6. Only compatible artifacts are published for the target environment.

Pact Broker and `can-i-deploy` are a candidate technology for this gate.
In that model, Storybook-derived frontend artifacts act as consumers of
backend provider capabilities. Publication to an environment is allowed only
when the broker reports that the consumer version is compatible with the
provider versions in that environment.

Open architecture hypothesis:

Storybook may become the repository for validated RFA and IFA artifacts. In
that model, Composer could resolve artifacts from Storybook or from a
Storybook-backed artifact repository. This would make usage observable and
would ensure that runtime artifacts have passed the expected validation path.

## 5.6 Contract Compatibility Gate

The Contract Compatibility Gate answers one deployment question:

```text
Can this frontend artifact version be published to this environment?
```

The answer depends on both sides:

- the frontend artifact and its required backend contracts;
- the provider versions currently deployed or released in the target
  environment.

Runtime flow:

1. Storybook validates a story, context, or RFA/IFA candidate.
2. The Contract Deriver produces or updates consumer contract candidates.
3. Provider verification results are recorded by the backend side.
4. Before publication, the gate checks compatibility for the target
   environment.
5. If compatible, the artifact can move to the next publication stage.
6. If incompatible, publication is blocked until providers satisfy the
   required contracts or the frontend artifact changes.

This prevents components, RFAs, IFAs, or pages from being published into an
environment that does not contain suitable backend provider versions.

Important boundary:

The gate is not a replacement for Storybook validation. It complements it.
Storybook validates frontend behavior and generated expectations. The
compatibility gate validates whether the target environment can actually
support those expectations.

## 5.7 Runtime Risks

- Storybook may validate behavior that later differs from Composer runtime
  behavior.
- Experiment overrides may become too permissive if scope semantics are not
  explicit.
- Contract candidates may be treated as final contracts too early.
- Frontend artifacts may be published to an environment whose providers do not
  satisfy the required contracts if the compatibility gate is skipped.
- Constraint validation may be skipped if it is not part of normal story
  execution.
- Artifact publication may become ambiguous if validated, draft, deprecated,
  and experimental artifacts are not clearly separated.
