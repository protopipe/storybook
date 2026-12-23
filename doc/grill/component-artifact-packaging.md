# Component Artifact Packaging — Grill Session

## Session state

- Phase: Discovery; no implementation or accepted package schema yet.
- Branch: `feature/component-artifact-packaging`.
- Base ref: `origin/main`.
- Base commit: `65ba97763a2e69eef00e25da1d1b149343ec1fb8`.
- Intended feature: `tests/bdd/features/component-artifact-packaging.feature`.
- Story: As a frontend developer, I want to build reusable component artifacts
  from the Cockpit application, so that Storybook and Composer can discover and
  compose them independently.

## User requirements

A component artifact may contain images, CSS, JavaScript/TypeScript sources and
HTML templates with one main template referenced by parents. Backend contracts,
scenario test data and a metadata document belong with the component. The page
renderer assembles resources into deterministic shared paths such as
`images/<atomic-type>/<component-name>/...`, with analogous CSS/JS organization.
GitHub Pages is proposed as a simple artifact repository, analogous to a static
Helm chart repository; this is not yet a publication authorization or a selected
Helm-compatible package format.

## Evidence

- [Template Package diagram from the composition presentation](https://files.speakerdeck.com/presentations/b1de4fe7082340df880eca12615f4e65/slide_31.jpg) shows a Template Package containing compiled
  template `main.js`, behavior `page.js`, styling `style.css`, and metadata
  `page.json`. It supports a component package boundary; it does not establish
  today's complete packaging/contract schema.
- Current tooling privately registers all Handlebars partials inside one page
  RFA. It does not yet delegate child inclusion through Composer's include ABI.
- [arc42 contracts](../arc42/08-cross-cutting-concepts.md) already requires
  replaceable child boundaries, matching namespace semantics and immutable Lab
  review inputs. Storage alone does not establish those boundaries.

## Independent Three Amigos questions

Product raised independent renderability, compatible child-version selection and
how consumers discover suitable artifacts. Development raised child inclusion
versus build-time inlining, resource/version collisions and required package
contents. Testing raised multi-version behavior, transitive completeness and the
scope/diagnosis of missing or invalid references. No discovery approval has been
claimed by any role.

## Clarified decisions — user follow-up

- Resource paths have a version segment, without an installation-dependent
  namespace or install-time reference replacement. For example,
  `images/<atomic-type>/<component-name>/<version>/...`; exact identity and
  encoding rules remain Design work.
- Composition namespaces still belong to the ABI/Page definition. Those select
  the actual RFA and associated resources for a slot; physical resource paths
  must not be confused with composition namespaces.
- Component artifacts are prepared intermediate outputs. Final compilation,
  assembly, minification and uglification happen for Pages. Whether earlier
  minification remains safely composable requires a technical Design check.
  Exact source retention and entrypoint representation are not settled by the
  phrase “partially built”.
- The renderer must render every Atomic Design level independently, although
  the Composer runtime renders Pages. Preserve replaceable child boundaries.
- GitHub Pages is sufficient for initial static hosting. Future CDN publication
  is required, but ownership between Composer and frontend tooling remains open.
  No publication has been authorized or performed in this session.

All three independent roles reviewed the packaging answers and identified the
dependency failure policy as the remaining blocking behavior question. The user
subsequently resolved it as recorded below; no new role approval is claimed.

## Design candidates and checks

Use metadata as a manifest for entrypoints, resources, dependencies, contracts
and fixtures; do not call that manifest a backend contract. Consider immutable
versioned archives and a discoverable static index, without requiring Helm's
package format. Resolve effective slot selections before collecting resources.
Verify that intermediate compilation and final optimization preserve the public
ABI, independent child overrides and simultaneous component versions. Do not
assume concatenation of minified files preserves behavior.

## Resolved dependency policy and compatibility workflow

Source: subsequent user clarification and request to record the rollout strategy.

- Page build tooling resolves/installs dependencies, for example through npm.
  Missing or incompatible dependencies are normal build errors and fail the
  Page build. No implicit fallback is introduced.
- Default compositions are automatically verified during the build.
- Experiments are initially verified manually in Storybook Lab before runtime
  rollout, using the selected versions, scenarios and available checks.
- Composer rollout starts with developers as the test group, optionally only
  the author, followed by tests in the real runtime before wider exposure.
- Composer must expose failures arising from runtime experiment substitutions;
  Storybook does not take over production error handling or assignment.
- Lab and runtime verification use the same concrete artifact versions and
  Composer replacement semantics. Mock-based preflight reduces risk but does
  not replace integration tests.

The durable quality strategy is documented in
[arc42 section 10.8](../arc42/10-quality-requirements.md#108-compatibility-verification-and-staged-experiment-rollout).
It is a target workflow, not evidence of implemented automatic checks or a
completed rollout.

No feature file, backend-contract format, storage deployment or production
behavior has been changed. The identified behavior question now has an explicit
answer; Design and role confirmation remain next. Performance, exact package
schema and compatibility verification criteria remain Design work.

## Delivery checkpoint — whole Cockpit artifact

The user selected a narrower initial slice: package the existing whole Page,
then deliver the repository generator separately. Three Amigos confirmed this
scope and design. Packaging now includes 41 files, executable main metadata,
all existing templates/TS, CSS, compiled JS, SVGs, contracts and mock states.
Three focused Cucumber examples/15 steps passed; three focused Node checks passed
(including the decompression budget); strict TypeScript passed. The first WIP
run failed because the package module did not exist, which is scaffolding
feedback, not a behavioral red assertion. Existing checks were not deliberately
broken to manufacture red. Full regression execution is pending at checkpoint.

Sol found that archive rejection still allowed unbounded decompression. Delivery
now bounds gzip output before parsing and has a regression independent of tar
headers; Sol approved that correction subject to remaining checks. Runtime
RFA layout/CSS remain unchanged. No live publication occurred.
