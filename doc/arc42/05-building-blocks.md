# 05 Building Block View

Status: target responsibilities; most Storybook blocks below are not yet
implemented. Historical broad capabilities such as contract derivation and
constraint validation remain goals, not proof of working subsystems.

## 5.1 Storybook blocks

| Block | Responsibility | Boundary |
| --- | --- | --- |
| Catalog/index | Browse applications, pages and Atomic Design constituents; show identities and usage | Discovery does not imply approval or compatibility |
| Build orchestration | Invoke component adapters; package static states/assets, scenarios and contract candidates | Can run locally/CI; no production request compilation |
| Component adapter | Compile a team's template technology to compatible server/browser artifacts | Preserve replaceable child boundaries; avoid Composer reimplementation |
| Scenario model and runner | Compose initial states, actions, expected events and resulting UI assertions | Owns story meaning and navigation; not backend truth |
| Provider simulator | Produce declared mock responses/events and failure cases | Explicit replacement for backend behavior in tests |
| Browser ABI adapter | Register/render artifacts and connect interactive code to event dispatch | Same contract semantics; concrete event API not yet selected |
| Lab management | Immutable revisions, grouped experiments, selection, deeplinks, banner and leave | Storybook-only bounded context |
| Persistence/publication adapter | Make Lab revisions and artifacts available to all users; track availability | Static hosting needs publication or an external write path |
| Contract export/verification orchestration | Trace candidate contracts to executable scenarios and provider results | Successful mocks do not certify a provider |

## 5.2 Adjacent blocks

Composer supplies runtime reference behavior and executes isolated integration
checks. Message Bridge supplies real transport for integration tests. Registry
and hosting supply artifact retrieval and static delivery. Backend providers
own business decisions and provider verification. See [chapter 3](03-context.md).

## 5.3 Current concrete implementation

`services/examplefrontendapplication/render.ts` invokes the pure Page-RFA build in
`src/build/cockpit.ts`, with validated fixtures, self-contained template
compilation, static export and watch mode. `src/abi/protopipe-abi.ts` is a browser
template registry, not an event bus.
`services/storybook` contains the TypeScript catalog and authoring service. The Rust scaffold has been removed. A file-backed revision store and static-state Story/Lab authoring are now
implemented. A general event-scenario runner is not.

See the [renderer analysis](../rendering-boundary-analysis.md) for verified gaps.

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


## Current catalog and authoring slice

Storybook consumes only built manifests and previews. Discovery identifies one
whole-page RFA and its states/contracts; internal templates are not promoted to
standalone artifacts. The example consumes the workspace compiler from
`services/frontend-tooling`. Node authoring persists shared immutable revisions
and copied dependencies, while session activation stays in browser state.
See [Storybook service](../../services/storybook/README.md) for exact limitations
and [ADR 0011](../adr/0011-separate-example-tooling-and-storybook-authoring.md).
