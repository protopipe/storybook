# 04 Solution Strategy

Status: agreed direction from the architecture session; target capabilities
are not implied to be implemented. See [implementation evidence](08-cross-cutting-concepts.md#85-current-implementation-and-evidence).

## 4.1 Build artifacts before executing them

Component projects compile their chosen frontend technology into versioned
RFA/IFA artifacts and browser resources. Build tooling may precompile templates,
bundle/minify code and styles, optimize assets, and produce compressed variants.
HTTP content negotiation and delivery remain hosting/runtime responsibilities.
Composer does not become a frontend compiler.

Storybook orchestrates builds and packages states, stories, mock fixtures and
contract candidates. A reusable build adapter can serve local development and
CI. Exact tools, artifact metadata schema and packaging are not selected yet.

## 4.2 Static stories with compatible runtime semantics

The current Storybook stores stories as ordered selections of pre-rendered
states. In the target model, a scenario names one situation and owns its test
data. A story links scenarios with actions and events, including simulated
provider reactions. A render is the concrete output of a scenario in a usage
context. The same component can run against story mocks or real transport
through adapters. See [ADR 0020](../adr/0020-declare-design-contracts-for-component-composition.md).

A story action may navigate to another generated HTML state, or deliver a
simulated event to IFAs on the current page. HTML navigation is a valid review
mechanism but does not itself verify the IFA event handler.

The browser runtime preserves Composer namespace/substitution semantics. It
must not invent a parallel composition language. Compatibility is checked
against a dedicated Composer environment; production infrastructure is not
used for previews. An always-running Composer is not required on static hosts.

## 4.3 Compose scenarios along Atomic Design

See [RFAs and framework modules](../rfas-and-framework-modules.md) for Page-only
publication, cross-team reuse and current include validation.

A parent scenario can select a different scenario for each child instance.
The composition supplies their shared usage context. Cross-component
transitions belong to the enclosing story. In the target integration build,
applicable design checks run for every rendered instance, including
descendants of intermediate components without a design contract.

A backend event may update several IFAs: for example, a confirmed cart change
updates cart content, item count and total. A story can exercise the transition
and the resulting scenario can show all three values together.

Scenario authors define coherent states. Story authors specify transitions and
any intermediate scenarios required to review pending or failure states.

## 4.4 Lab semantics

A Lab configuration is a persistent collection of experiments selectable by
all Storybook users. Activation affects the current user's session only.
The Lab bounded context lives entirely in Storybook; Composer sees ordinary
experiment configuration and assignments, never a Lab entity.

A deeplink directly activates an immutable configuration revision. It pins the
base page configuration, artifact versions, mock data and corporate identity
needed to reproduce that review. Mutable snapshot tags alone are insufficient.
Editing creates a new revision rather than changing an existing link's meaning.

An active Lab has a continuously visible banner showing its identity and a
leave action. Leaving restores the current production-default configuration,
using isolated review execution. No selected Lab means that default baseline;
it does not mean contacting a production Composer or backend.

Cleanup may remove old Labs and artifacts. If the referenced Lab or a required
dependency is unavailable, display “This Lab no longer exists.” Do not silently
substitute newer dependencies or activate the default as if the Lab succeeded.
Users may deliberately leave that view for the default. Retention periods and
cleanup implementation remain open.

## 4.5 Shared experiment contract

`scope.path` selects URL routes. `scope.namespace` selects component composition
locations. Composer currently supports exact namespace matches, trailing `.*`
for descendants, and no namespace restriction for all matching old-RFA uses.
It is not a general JSONPath/XPath implementation. Repeated inclusions require
appropriate instance indices to distinguish them.

In real Composer execution, assignment uses `pp_experiment_<id>=<variant>` and
the existing consent mechanism. Static Storybook execution represents the
selected experiments in its own session state and applies equivalent rules;
it does not require production cookies or a broker. Cookie bridging and origin
layout for integration previews are implementation details still to be designed.

Grouped experiment conflict handling and ordering remain open. In particular,
without a Lab, unrelated registered experiments must not accidentally change
the promised default baseline. Baseline isolation must be verified explicitly.

## 4.6 Decisions and unresolved choices

The local architecture decision is recorded in [ADR 0008](../adr/0008-separate-static-story-execution-from-production-composition.md).
Contract/mock tooling has not been selected. Pact, Specmatic-like approaches,
AsyncAPI and JSON Schema require evaluation against executable async flows,
correlation, rejection and provider verification requirements; naming a candidate
is not adoption. [Chapter 10](10-quality-requirements.md) defines validation.
