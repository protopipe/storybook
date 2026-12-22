# Rendering boundary analysis

Status: implementation analysis retained as evidence. The subsequent architecture
session refined its deployment recommendation: static story playback does not
require Composer. See [ADR 0008](adr/0008-separate-static-story-execution-from-production-composition.md)
and [arc42 chapter 4](arc42/04-solution-strategy.md) for the current direction.

Inspected Storybook revision `91c8fd1` and Composer revision `a295d26`.
The earlier scaffold alignment is present locally; the Cockpit implementation
was not modified for this analysis.

## Finding

Independent frontend build tooling does not require independent composition
semantics. Component projects should compile sources into deployable artifacts;
Storybook should orchestrate catalog, scenarios, mocks, and Lab review; Composer
should execute the resulting artifacts through its existing runtime contract.

Minification, bundling, asset optimization, and precompression belong to the
artifact build pipeline. HTTP content negotiation and actual transfer encoding
remain delivery concerns. Source templates must not become a Composer dependency.

## Current Cockpit renderer

`services/cockpit/render.js` currently combines:

- filesystem discovery of pages, JSON states, and organism partials;
- default/state mock-data merging and static Handlebars rendering;
- browser template precompilation, asset copying, and watch behavior;
- a special path copying the root prototype HTML instead of rendering states.

It does not implement a full artifact registry, deployment manifest, executable
interaction scenarios, contract generation, or an optimization pipeline.
Discovery covers organism partials, not the complete Atomic Design hierarchy.

The special Cockpit path returns before mock-data resolution. A successful
`npm run build` generated three byte-identical HTML files for default,
growth-acceleration, and market-pressure. Each includes hardcoded prototype
data and browser DOM code from the root `index.html`.

The normal template path renders HTML before assigning `pageData.partialScripts`,
so its template cannot use the subsequently generated script list during that
render. Custom helpers are registered in Node but not in the emitted browser
runtime. An isolated execution with the Handlebars runtime, emitted ABI shim,
partial, page bundle, and default data failed with `Missing helper: "merge"`.
The browser bundle also requires `window`; direct execution in a server-style
JavaScript context failed with `window is not defined`.

## Contract gap

The Cockpit browser ABI registers Handlebars templates and partials under
`window.protopipeAbi`. Composer registers JavaScript RFA source and currently
invokes it as `render(context, partials)`. Its `partials.include` owns namespace
creation, optional instance indices, and experiment substitution.

This concrete ABI is more specific than ADR-0003's conceptual
`render(data, context) -> html (+meta)` contract. Sharing HTTP endpoints alone
does not establish artifact or behavioral compatibility.

Native Handlebars partial expansion bypasses Composer's include mechanism. If a
build inlines every child into one root RFA, those children cease to be separately
addressable Composer replacement points. A frontend adapter must preserve
intended artifact boundaries and delegate composition to that contract.

## Recommended boundary

1. Component tooling compiles templates and browser behavior, supplies required
   runtime/helpers, builds assets, and emits independently addressable RFA/IFA
   artifacts plus proposed metadata and scenario definitions.
2. Storybook orchestrates local builds, mock-backed scenarios, discovery and
   indexing, Lab configurations, and review. It consumes versioned build outputs.
3. A dedicated Composer instance executes previews using the production runtime
   contract and ordinary experiments, isolated from production state.
4. Browser interaction and optional rerendering use compatible artifact adapters
   without duplicating Composer experiment and namespace resolution rules.

Isomorphic templates mean shared render logic usable in server and browser
environments; they do not require identical host implementations. The supplied
Speaker Deck presentation includes Catalan, runtime route configuration, and
isomorphic templating material; the inspected isomorphic slide shows Java hosting
V8. This supports separating template compilation from the host runtime.

## Next validation slice

Compile one organism and one page into Composer-compatible artifacts, render
two distinct mock states, replace one indexed organism occurrence through an
experiment, and check corresponding browser render output with the same inputs.
This would validate the boundary before deciding on pipeline tools or a new ADR.

Build and isolated bundle execution were checked. Full browser behavior,
Composer integration, IFA event execution, and BigPipe streaming were not tested.
