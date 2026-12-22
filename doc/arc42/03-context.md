# 03 System Context and Responsibilities

Status: agreed architectural direction, with implementation gaps identified
below. This chapter does not claim that the target runtime already exists.

## 3.1 Purpose and users

Storybook is the frontend and UX perspective on an enterprise application and
development landscape. UX and frontend practitioners are its primary users;
product, backend, QA, and architecture use the same executable stories for
review. ProtoCatalog is adjacent product context, not part of this runtime.

The catalog is organized top-down:

Application → Page → Template → Organism → Molecule → Atom.

A component may be referenced by several applications. Shared components must
support the relevant corporate identities. Catalog placement is not exclusive
ownership. The home page explains the tool and provides entry into the catalog.

## 3.2 Responsibility boundaries

| Boundary | Owns | Does not own |
| --- | --- | --- |
| Component project and its team | Template/style/script sources, RFA/IFA behavior, component states and scenarios, declared inputs/events, build adapters | Lab identity, story routing, experiment assignment, backend business decisions |
| Storybook build tooling | Orchestration of component builds, static HTML and browser assets, scenario packaging and contract-candidate export | Production request handling or business state |
| Storybook browser runtime | Catalog, scenario execution, simulated backend reactions, Lab activation/banner/navigation, browser adapters honoring shared semantics | Production backend execution or a new meaning for Composer namespaces |
| Storybook configuration persistence/publishing | Immutable Lab revisions, shared selection, deeplinks and cleanup records | Production experiment administration |
| Composer | Production page composition, RFA execution, namespace-based substitution and authoritative production experiment assignment | Lab concepts, story definitions, mock scenario selection or asset compilation |
| Client messaging adapter and Message Bridge | Event envelopes, dispatch/transport, correlation and configured channel delivery | Story meaning, business validation or authoring Lab configurations |
| Backend provider | Domain rules, authoritative business state, business/response events and provider verification | Frontend mock scenarios as production truth |
| Artifact storage/registry | Retrieval and retention of versioned build outputs | Implicit approval through discovery |
| CI and deployment tooling | Build, verification, publication and production configuration deployment | New component semantics |

Registry technology, ownership of a reusable browser messaging package, and
Lab persistence technology remain open. The table establishes responsibilities,
not a selected product or a mandatory new service for each row.

## 3.3 Static publication and production are separate

A published catalog and mock-backed story can run entirely from static HTML,
JSON, JavaScript, styles, and assets, including on GitHub Pages. No Composer,
Message Bridge, broker, or backend is required while playing such a story.

A dedicated Composer environment may execute compatibility checks locally or
in CI and support integration previews. It must be isolated from production
instances, mutable configuration, experiment assignments, and data. It is not
a mandatory dependency of static publication.

Storybook and production share artifact and event semantics, not necessarily
host implementation. HTTP API compatibility alone is insufficient: nested
composition, namespace identities, replacement scope, data and event behavior
must remain compatible. See [contracts and ABI](08-cross-cutting-concepts.md).

## 3.4 Mock boundary

Storybook may simulate a backend provider's response or business event from a
scenario. The simulator is explicitly a test double for that provider. An IFA
must not emit authoritative business events or implement backend domain rules.
Components communicate only through explicit events, without direct calls or
implicit shared state. This follows Composer ADR-0011 and ADR-0013.

The real Message Bridge is required for transport integration checks, not for
a static story. A mock-backed story does not prove delivery durability, broker
routing, provider correctness, or production performance.

## 3.5 Discovery and lifecycle boundary

Local source discovery and published-artifact discovery are different concerns.
The example compiler scans its local source folders. Storybook separately reads
built `catalog.manifest.json` files from explicitly configured directories.
External registry/index integration remains open; discovery never implies approval.

Local development → published snapshot → Lab review → released version →
deprecation → retention-based cleanup is the intended lifecycle outline.
Promotion rules, metadata format, discovery protocol and retention periods
remain to be designed. Snapshot availability is not production approval.

## 3.6 Contract sources

Canonical platform reasoning is in [Noesis](https://github.com/protopipe/noesis).
Composer ADR-0003/0004/0011–0015 and its concrete implementation define the
rendering, experiment and messaging reference. Storybook owns scenario and Lab
models. Component teams own consumer expectations; backend teams validate and
implement provider contracts. Exact source ownership and evidence are listed in
[chapter 8](08-cross-cutting-concepts.md).


## 3.7 Implemented service boundaries

- `services/examplefrontendapplication` is the reference consumer, renamed from
  `cockpit`. Component-owned fixtures, contracts and visual tests remain there.
- `services/frontend-tooling` provides the extracted pure compiler without
  Cockpit-specific paths. It is not yet a published CLI.
- `services/storybook` implements the catalog UI, file-backed authoring API,
  immutable Story/Lab snapshots and user-session activation.
- The former Rust scaffold and Cargo acceptance runner have been removed.
- Root `tests/framework` and `tests/storybook` validate reusable behavior.

ProtoCatalog federates feature/scenario/contract identity, ownership and
cross-component compatibility. Local components retain their source-of-truth
artifacts. Storybook supplies a frontend view and review evidence; it is not a
second enterprise-wide specification graph. Integration identity/ownership
schemas remain open.

See [ADR 0011](../adr/0011-separate-example-tooling-and-storybook-authoring.md).
