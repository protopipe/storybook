# 08 Contracts and Template ABI

Status: separates existing interfaces from required semantics and proposed
extensions. This document is not a completed machine-readable ABI specification.

## 8.1 Contract ownership and location

| Contract | Canonical owner/location now | Storybook responsibility |
| --- | --- | --- |
| RFA pure rendering | Composer ADR-0003; `services/composer/src/render/js/` | Build compatible artifacts; test server/browser equivalence |
| IFA interaction model | Composer ADR-0011/0012/0013 | Model scenarios and preserve event-only interaction |
| Page actions and experiment configuration | Composer `src/page/interaction.rs`, `src/experiment/config.rs`, namespace/include runtime | Honor action/channel and replacement semantics |
| Transport envelope | Message Bridge `services/messagebridge/src/main.rs`; ADR-0014/0015 | Simulate/transport compatible events and preserve IDs |
| Existing Cockpit browser ABI | `services/frontend-runtime/src/index.ts` | Recognize prototype limitations; do not assume event support |
| Component states, scenarios and consumer expectations | Component-owned versioned sources; only prototype JSON states exist today | Compose, run, package and trace them |
| Lab and story model | Storybook bounded context; initial static-state revision model in `services/storybook/src/store.ts` | Version immutable configurations and declare scenario semantics |
| Provider contract | Backend provider owns implementation and verification | Export candidates and retain verification traceability |

Composer source references refer to
[protopipe-ui-composition-platform](https://github.com/protopipe/protopipe-ui-composition-platform/tree/a295d26152d54dcbc08a036252f33a8591a43dfb).
A shared versioned schema/package may later make the contract independently
consumable. No shared ABI package or final schema location has been selected.

## 8.2 Rendering ABI from a template's perspective

Conceptual RFA contract from ADR-0003:

```text
render(data, context) -> html (+metadata)
```

Concrete inspected Composer JavaScript ABI:

```javascript
function render(context, partials) {
  return partials.include('child-rfa-id', context, optionalInstanceIndex);
}
```

The actual callable receives context and an include capability; it is not the
same argument list as the conceptual contract. `partials.include` constructs
the composition namespace, selects a replacement and calls the resolved child.
The optional index distinguishes repeated instances. The current output helper
returns strings directly and JSON-stringifies other values; a complete metadata
and asset-manifest ABI is not established by the conceptual `(+metadata)` label.

Under ADR 0015, build adapters translate supported template syntax to plain
JavaScript and preserve include points. Inlining children would remove Composer
replacement points even if the rendered HTML stayed identical.

The Cockpit browser adapter exposes the following rendering operations.

```javascript
window.protopipeAbi.registerRfa(id, renderFunction);
const html = window.protopipeAbi.renderTemplate(id, data, replacements);
```

The browser host resolves indexed namespaces and substitutions for string
output. It does not supply event publication, subscriptions or IFA lifecycle.
Browser access belongs in the host adapter. Pure renderers also run on the server.

## 8.3 Interactive ABI requirements — method names not selected

From the component's perspective, the host must supply:

- explicit initial state and render context;
- publication of declared interaction events;
- subscriptions/handlers for declared incoming events;
- event/correlation identity and lifecycle information;
- disposal of handlers when a component is removed or a story changes.

ADR-0013 describes `initialize(initialState, context) -> { render(), handle(event) }`.
This is the architectural IFA model, not a claim that a complete browser SDK
implements it today. Concrete `emit`/`subscribe` API names, payload schemas,
ordering, duplicate handling and adapter packaging still require specification.

Only interactive code uses these capabilities; pure templates/RFAs render
explicit input. Components must not call each other, hold implicit shared state,
select Labs or interpret a story's next-page rule. Story runner owns navigation.

Real transport and scenario simulation are adapters behind the same component
expectations. Story mocks may act as backend providers; IFAs may not manufacture
authoritative business events. No global tick/transaction/virtual-DOM guarantee
has been adopted.

## 8.4 Scenarios and backend contract candidates

In the target model, a scenario names one situation and supplies its state and
test data. Organisms and Pages can reuse child scenarios. A story connects
scenarios through actions and events, with expected outgoing events and
simulated incoming responses where relevant. Pending, rejection and failure
paths can each refer to named scenarios.

For example: add-product action → interaction event → pending UI → correlated
mock backend confirmation → cart contents, count and total update consistently.
A static HTML transition can represent that flow for review; event-handler
correctness needs an actual IFA execution test as well.

Examples alone do not infer complete contracts. Schema constraints, versions,
required fields, correlation and declared error cases must be explicit and
linked to scenarios. Derived contracts are consumer expectations until verified
by actual providers. OpenAPI/AsyncAPI/JSON Schema or other tooling is not selected.

The inspected transport envelope includes `message_id`, `correlation_id`,
`ifa_id`, `name`, `context` and `payload`. Bridge channel registration currently
maps IFA/event names to exchange/routing key. This is not yet a complete schema,
compatibility policy or implementation of every logical `publish`/`consume`
capability described by the Page model.

## 8.5 Historical implementation evidence

Inspected Composer `a295d26` and Storybook `91c8fd1` (plus local doc alignment).

| Surface | Evidence and limitation |
| --- | --- |
| Composer rendering | RFA registry, include, indexed namespaces and replacements implemented in `src/render/js`; Rust host uses Deno/V8 |
| IFA configuration | Action validation implemented; full browser dispatch SDK not found |
| Message Bridge | HTTP `POST /messages` publishes to RabbitMQ; worker-mock BDD path has step implementations |
| Responses/polling | Described in ADRs/features; inspected service has no GET polling endpoint and no complete browser round trip |
| Client-config feature | `interaction-client-config.feature` contains rules but no executable scenarios |
| Other messaging features | Some response/governance scenarios have no matching step implementations; absence of a WIP tag is not completion evidence |
| Cockpit rendering | Build succeeds but all three state HTML files are identical due to root-HTML shortcut; isolated browser template execution fails on missing `merge` helper |
| Storybook ABI | Template registration/rendering only; no event bus or scenario runtime |

Full code findings: [renderer analysis](../rendering-boundary-analysis.md).
These are source/build observations, not successful full-stack test results.

## First implemented RFA slice

The subsequent MVP increment implements the whole Cockpit page as one pure RFA,
with validated JSON Schema input at `context.data`, distinct static mock states,
a self-contained Composer-style artifact and browser template-registry adapter.
Preview state links remain outside the RFA. The older renderer observations
above are historical evidence; the root-HTML shortcut and missing-helper path
are replaced by the self-contained build. Internal partials are not separately
replaceable yet. No event bus, IFA behavior or backend provider verification is
claimed. See [ADR 0009](../adr/0009-build-cockpit-as-a-pure-page-rfa-with-a-rendering-data-contract.md)
and the [Cockpit build/contract documentation](../../services/examplefrontendapplication/README.md).

Fast tests run with `npm test`; `npm run build` validates and exports all states.
Compose profile `frontend` runs both through `test-frontend` locally and in CI.
Node tests and static Chromium navigation passed; Composer's reference JavaScript
rendering code was exercised, but the full Rust/Deno service and container
profile were not executed in this environment.


## 8.6 First executable visual contract

The Cockpit visual contract lives at
`services/examplefrontendapplication/contracts/cockpit-visual.contract.json` and is exported to
`dist/cockpit/contracts/`. It is component-owned input, executed by Playwright;
it is separate from the data schema and does not add methods to the template
ABI. Existing internal strategy-card bounds are checked in whole-page context.
See [ADR 0010](../adr/0010-use-playwright-for-browser-and-visual-contract-tests.md).

### Cockpit pitch design restoration

The Cockpit Page RFA now follows the published `cockpit-in-action` slide's
embedded `ProtopipeCockpit.html#overview`, not the earlier generic Handlebars
styling. Design provenance and adaptations are documented in the
[Cockpit README](../../services/examplefrontendapplication/README.md#visual-reference-published-cockpit-in-action).
Visual contract revision 2 captures the green/red theme and responsive column
structure. Charts use structured, validated path/marker inputs and pure internal
templates. The real logo is packaged locally. No IFA/event logic is introduced.


## 8.7 First artifact-discovery and authoring protocol

The example emits `dist/catalog.manifest.json` with `schemaVersion: 1`, an
application identity, and published components. Components carry identity,
RFA/IFA kind, Atomic Design level, artifact/version, named input/preview paths,
contract paths and internal-template references. The catalog lists the Page RFA. Its four child RFAs are independently
replaceable and packaged separately for distribution. `services/storybook/src/catalog.ts` resolves and checks
these paths within configured build roots. This local protocol is not a final
external registry standard or a ProtoCatalog identity scheme.

Saved Story/Lab records refer to copied immutable build outputs. Stories contain
ordered static-state steps. Labs retain a selected state for pinned preview and
can optionally declare a versioned component replacement and namespace. Each
Lab revision exports a separate standard Composer Experiment configuration with
control and challenger variants. Storybook does not contact Composer. Artifact
availability and compatibility remain deployment-side checks. The browser
continues to play pinned pre-rendered HTML. File hashes protect retained
snapshot identities. Revision updates create new records; removed or changed
snapshot dependencies return HTTP 410.

See [service API and limitations](../../services/storybook/README.md).

## 8.8 Framework-neutral compiler target

[ADR 0015](../adr/0015-compile-rfas-to-a-framework-neutral-rendering-abi.md)
supersedes the earlier engine packaging guidance for new RFAs. Tooling parses
Handlebars at build time and emits ordinary JavaScript for escaped JSON paths,
conditions, array iteration, indices and static component calls. A Page and its
children have separate registration records. A child receives the selected data
under the same binding while preserving the parent context. The host resolves
indexed namespaces and substitutions. Unsupported syntax fails during the build.

Cockpit also uses the [TSX subset](../../services/frontend-tooling/README.md)
for a status-row Molecule between the Handlebars Page and status-value Atom.
The compiler preserves both includes. Only the Page loop supplies an index.
The native React preview uses an optional context provider and an inline span.
The deployed RFAs execute without React or Handlebars.

## 8.9 Design contract ownership and validation

Target architecture from [ADR 0020](../adr/0020-declare-design-contracts-for-component-composition.md). Components own their versioned design
contracts. Publishers resolve static references before publication. Integration
builds resolve rendered targets inside each applicable instance and keep
inherited checks active through every composition level. Required targets
must resolve with their declared cardinality. A valid requirement outside the
selected contexts is reported as untested.

A design-only component may publish reusable rulesets without producing a
render. A comparison variant may cite a design and declare explicit deviations.
Experiment substitution uses the selected artifact's contract and preserves
the rest of the composition's guarantees. See
[Noesis M-020](https://github.com/protopipe/noesis/blob/main/doc/07_mechanics/approved/M-020_no-experiment_without_stable-invariants.md).

### First browser adapter slice

The frontend tooling compiles a subset of Design Contract DSL and evaluates it
against prepared Playwright views. The [Cockpit preview build](../../services/examplefrontendapplication/README.md#check-design-contracts-during-the-preview-build)
accepts explicit contract sources and class-based component boundaries.
It validates those sources before rendering and checks the prepared views
before exporting. Current coverage includes required and optional selectors,
cardinality, measurements, usage tags, scenario filters, rulesets and geometric
row and column checks. Ordered selection uses visual reading order and is
evaluated within each group. Equal spacing compares gaps on the axis defined
by the grouping. The non-overlap assertion also works on an ungrouped
collection. Unsupported statements cause a syntax error.

Design comparisons resolve before browser preparation. The adapter supports
multiple compatible templates, numeric replacements and predicate omissions
at the root or within a mirrored template path. A source-qualified exception
restricts matching to a specific ruleset. Whole-ruleset omissions can remove
contributions at the template root or at a mirrored target path. Static numeric conflict checking includes
ordered selections whose targets overlap by construction. Each exception is an inline
`except` statement under its selected path, including `except without`
for an omission. The statement applies only to its comparison.
The publisher catalog can provide the context tag combinations used for
conflict checks.

The browser adapter prepares explicit top, bottom and scoped named scroll
positions. It observes the viewport at the requested position and uses the
initial geometry for fold assertions. It restores page and nested scroll
offsets after observing each view. The adapter expects a stable rendered DOM.

The adapter observes `enabled` and `disabled` using native HTML control
states and the nearest valid `aria-disabled` declaration on a supported
control or its ancestors. A natively disabled control stays disabled.
Custom controls require a recognized first role token. These assertions
observe activation state independently of the viewport and dispatch no
input.

The two spellings of full visibility resolve to the same assertion,
including in comparison exceptions. For rectangular layouts, Chromium
supplies the clipping rectangle through an intersection observer. An expanded
observer root removes the viewport boundary while preserving nested clipping
at the prepared scroll position. The adapter subtracts the union of proven
opaque covers using Chromium's paint order. An overlay can obscure the
target even if it accepts no pointer input. A completely transparent,
unpainted overlay leaves visual visibility unchanged.

An applicable observation with insufficient browser evidence aborts the build
with a capability error for the owning contract and scenario. Examples include
ambiguous paint order, effects that alter the paint shape, untracked paint
layers, and fractional cover edges without pixel alignment. The build returns
no assertion results on that path. Context and scenario filters and scoped
selection determine applicability.

For a rectangular enabled control, `clickable` requires the whole
interaction box to be inside the prepared viewport and clipping bounds.
The adapter rules out competing receiver rectangles before a pass. It uses
Chromium hit tests to confirm a blocking point without dispatching input.
Transparent elements can intercept clicks. The adapter accounts for
Chromium hitting a neighboring receiver slightly before its layout edge.
An inconclusive check, such as a nonrectangular hit shape, an overlapping
candidate with no proven blocker, or an independently interactive descendant,
reports a capability error.

The Cockpit build discovers `index.design` beside selected component
templates, including transitive children. It verifies a design against the
browser roots of its owning artifact before emitting preview files or
versioned packages. Package manifests identify the design file, its declared
object and its checksum. The tooling can also read the verified design
declarations from selected archives. The application controls the composition,
scenarios and usage contexts supplied to the Playwright reference adapter.

Failed checks in the Cockpit build record a static, content-addressed preview.
The Storybook URL opens its recorded viewport and scroll landing and marks
the instance. A CI server can serve the recording at a configured base URL.

The adapter supports pure translations aligned to CSS and device pixels.
A clipped outer SVG with pixel-aligned bounds cannot intercept a disjoint
control. An expanding SVG stroke or a fractional paint fringe at the target
edge remains inconclusive when the browser provides insufficient evidence.
General paint and pointer geometry beyond the supported cases remain open.
