# 04 Building Block View

This chapter describes the main building blocks of Storybook as an executable
frontend specification and validation environment.

The view is intentionally conceptual. It defines responsibilities and
boundaries before implementation technology is fixed.

## 4.1 Storybook Black Box

Storybook receives frontend source artifacts, product and UX intent, and
specification artifacts. It makes components, contexts, and user flows
reviewable and executable.

Input:

- frontend component repositories;
- templates, JavaScript, styles, assets, and metadata;
- contexts and mock data;
- user flows and interaction stories;
- visual constraints and design tokens;
- experiment substitution definitions.

Output:

- component previews;
- executable stories;
- validated contexts;
- backend contract candidates;
- RFA and IFA artifact candidates;
- deployable page candidates;
- documentation for humans and AI-assisted workflows.

Storybook is not the production Composer. It validates frontend intent before
validated artifacts flow into runtime systems.

## 4.2 Level 1 Building Blocks

| Building Block | Responsibility |
| --- | --- |
| Component Catalog / Sandbox | Renders components in isolation and makes atomic design levels inspectable. |
| Story Runtime | Executes interactive user flows using pages, contexts, mock data, and actions. |
| Context Registry | Owns named contexts, mock data, variants, states, and context composition. |
| Action Model | Describes user-triggered or system-triggered transitions between contexts. |
| Constraint Model | Describes visual and behavioral invariants that must survive composition. |
| Constraint Validator | Checks whether rendered compositions preserve required constraints. |
| Experiment Substitution Model | Describes explicit artifact replacement for controlled experiments. |
| Contract Deriver | Derives backend contract candidates from validated stories and actions. |
| Contract Compatibility Gate | Checks whether required backend providers satisfy the contracts for a target environment. |
| Artifact Repository | Stores validated Storybook artifacts and generated candidates. |
| Documentation Export | Produces human-readable and machine-readable architecture context. |

## 4.3 Component Catalog / Sandbox

The Component Catalog / Sandbox makes frontend components inspectable in
isolation.

It supports atomic design as a structural reference:

- Atoms;
- Molecules;
- Organisms;
- Templates;
- Pages.

Responsibilities:

- render components with selected contexts;
- expose variants, states, and edge cases;
- make visual constraints inspectable;
- provide a stable place for UX, product, frontend, and architecture review;
- avoid dependency on one shared frontend framework baseline.

Important boundary:

The sandbox shows and validates components. It does not define business flows
by itself. Business flow behavior belongs to stories.

## 4.4 Story Runtime

The Story Runtime executes user flows as interactive stories.

A story can include:

- one or more pages;
- a start context;
- user interactions;
- actions;
- context transitions;
- expected events;
- expected UI states;
- backend contract candidates;
- relevant metrics or qualitative success signals.

Responsibilities:

- make frontend behavior executable before backend integration;
- simulate or document interactions;
- connect pages, contexts, actions, and expected results;
- provide a reviewable artifact for UX test participants and product roles;
- serve as the primary source for contract derivation.

Important boundary:

The Story Runtime is not statistical experiment evaluation. It can describe and
execute variants, but it does not decide experiment success.

## 4.5 Context Registry

The Context Registry owns named contexts.

A context describes a component or story with concrete data, state, variants,
and constraints. Mock data belongs to contexts and must not be hidden inside
ad hoc stories.

Responsibilities:

- provide stable namespaced context identities;
- store reusable mock data;
- describe variants and edge cases;
- support context composition;
- make implicit assumptions visible.

Examples of context types:

- default state;
- loading state;
- empty state;
- error state;
- long text variant;
- missing media variant;
- filled or populated state.

Important boundary:

The Context Registry does not own productive domain data. It owns frontend
validation data and business-relevant examples.

## 4.6 Action Model

The Action Model describes explicit transitions.

An action can represent:

- a user interaction;
- a system-triggered transition;
- an event-producing behavior;
- a backend-relevant capability request.

Responsibilities:

- connect interactions to context changes;
- document expected events;
- identify backend contract needs;
- prevent hidden state changes inside stories.

Invariant:

If an action changes context, the source and target context must be explicit.

## 4.7 Constraint Model And Validator

The Constraint Model describes preserved constraints and invariants.

The Constraint Validator checks whether those constraints still hold when
components are composed into larger structures.

Responsibilities:

- describe visual constraints such as spacing, tokens, alignment, hit areas,
  typography, and layout guarantees;
- preserve lower-level component constraints across composition boundaries;
- detect parent-level overrides that silently weaken component guarantees;
- support experiment validation without implicit mutation.

Important boundary:

Visual constraints are not only documentation. They must become enforceable
through validation, even if the first implementation starts with a small subset
of checks.

## 4.8 Experiment Substitution Model

The Experiment Substitution Model defines how experiments introduce change.

Experiments must not silently mutate existing artifacts. If a visual or
behavioral invariant changes, the changed element must be introduced as an
explicit artifact, version, variant, or context.

Responsibilities:

- describe explicit replacement of components or contexts;
- describe explicit page or context data overrides;
- describe explicit RFA or IFA overrides;
- preserve comparability between control and experiment;
- prevent CSS overrides or hidden prop changes from weakening invariants;
- prevent variant logic from leaking into RFAs or IFAs;
- make experimental variability visible.

Composition-scoped artifact override concept:

```yaml
overrides:
  - path: o_cart
    old: a_primary-button_v1
    new: a_primary-button_v2
```

Artifact names follow the convention `<type>_<name-with-hyphens>_<version>`, and
composition paths are joined with dots. Example artifact identities are:

```text
o_cart.a_primary-button_v1
o_cart.a_primary-button_v2
```

The override is scoped to the composition path. The effective artifact identity
is derived from the path and the referenced artifact version.

This prevents a local experiment from becoming an implicit global component
replacement.

A global replacement can be expressed either by using a wildcard path or by
omitting the path, depending on the final artifact schema:

```yaml
overrides:
  - path: "*"
    old: a_primary-button_v1
    new: a_primary-button_v2
```

or:

```yaml
overrides:
  - old: a_primary-button_v1
    new: a_primary-button_v2
```

The schema must make this distinction explicit so that local and global
replacement semantics cannot be confused.

Runtime-oriented data override concept:

```yaml
experiment_id: welcome_message_test
variants:
  - id: variant_a
    weight: 50
  - id: variant_b
    weight: 50
    overrides:
      data:
        introduction:
          type: static
          value: Hello Mate
```

This keeps the RFA stable. The experiment changes selected page or context data
declaratively instead of adding variant-specific branching logic to the RFA.

Runtime-oriented RFA override concept:

```yaml
experiment_id: checkout_partial_test
variants:
  - id: control
    weight: 50
  - id: variant_b
    weight: 50
    overrides:
      rfa:
        old: checkout-summary-rfa
        new: checkout-summary-rfa-v2
```

This replaces a selected RFA explicitly. The replacement RFA owns its own
constraints and behavior. The original RFA is not modified in place.

Storybook should be able to render and validate such variants before they are
introduced into runtime configuration.

## 4.9 Contract Deriver

The Contract Deriver transforms validated frontend behavior into backend
contract candidates.

Responsibilities:

- inspect stories, actions, contexts, and expected events;
- derive backend capability needs;
- generate or update contract candidates;
- provide input for backend discussion and implementation;
- keep frontend/backend expectations connected to executable stories.

Important boundary:

A contract candidate is not automatically a final backend contract. Backend
teams must challenge domain rules, validation, errors, security, and lifecycle
concerns.

## 4.10 Contract Compatibility Gate

The Contract Compatibility Gate prevents publishing components, RFAs, IFAs, or
pages into an environment unless the required backend providers satisfy the
relevant contracts.

This building block may be implemented with Pact Broker and its
`can-i-deploy` capability, or with an equivalent contract compatibility
mechanism.

Responsibilities:

- map Storybook-derived contract candidates to consumer contracts;
- check whether provider versions deployed or released in a target environment
  satisfy those contracts;
- block publication when required provider capabilities are missing or
  incompatible;
- record which artifact version is compatible with which environment;
- provide a clear deployment decision for staged publication.

Publication invariant:

Frontend artifacts may only be published to a target environment if the
environment contains compatible provider versions for all required contracts.

Important boundary:

The gate decides compatibility for a target environment. It does not replace
backend implementation, provider verification, or operational deployment
mechanisms.

## 4.11 Artifact Repository

The Artifact Repository stores validated Storybook artifacts and generated
candidates.

Potential contents:

- validated stories;
- validated contexts;
- component metadata;
- constraint definitions;
- contract candidates;
- RFA and IFA artifact candidates;
- deployable page candidates;
- generated documentation.

Responsibilities:

- provide stable artifact identities;
- make artifact status visible;
- support staged publication into downstream systems;
- enable later usage tracking if Composer resolves artifacts from this
  repository.

Open architecture hypothesis:

Storybook may act as the repository for validated RFA and IFA artifacts. This
would allow Composer to consume only artifacts that have passed the Storybook
validation path and would make runtime usage observable.

Staged publication states may include:

- draft;
- validated in Storybook;
- contract-compatible for environment;
- published to environment;
- deprecated;
- withdrawn.

## 4.12 Documentation Export

Documentation Export turns validated artifacts and decisions into inspectable
documentation.

Responsibilities:

- generate or maintain Markdown documentation;
- provide machine-readable summaries for AI-assisted workflows;
- expose assumptions, risks, decisions, and invariants;
- keep architecture documentation connected to executable artifacts.

Preferred formats are text-based and reviewable:

- Markdown;
- YAML;
- JSON;
- generated SVG diagrams;
- generated contract documents.

## 4.13 Building Block Risks

- The sandbox may become a visual gallery if it is not connected to contexts,
  actions, and constraints.
- The Story Runtime may drift from Composer behavior if composition assumptions
  are not aligned.
- Contexts may become disposable demo data if ownership and versioning are not
  explicit.
- Constraint validation may remain too weak if checks are only documented.
- Contract candidates may create false confidence if backend teams do not
  challenge domain rules and edge cases.
- Components may be published into an environment whose backend providers do
  not satisfy the required contracts.
- The Artifact Repository may become an ungoverned dump if artifact status,
  ownership, and publication rules are unclear.
