# Protopipe Cockpit — Page and child RFAs

Cockpit is currently a pure page RFA: `render(context, partials) -> html`, with
its complete rendering data bound to `context.data`. It has no IFA event logic,
backend calls, experiment assignment or browser DOM effects. The Page includes a React status row
for each health entry. Each row includes a Handlebars status value. These two
children, the strategy card and the trend chart have separate RFA registrations
in the local preview and separate versioned packages.

## Build and verify

```sh
npm ci
npm test
npm run build
npx playwright install chromium
npm run test:browser
npm run preview
```

Install dependencies from the repository root with `npm ci` (the root workspace
lockfile is authoritative). Application build commands can run from this directory;
run browser tests from the repository root. From the repository root, the common
local/CI container entrypoint is:

```sh
podman-compose -f compose.yaml --profile frontend run --rm test-frontend
```

`npm run dev` rebuilds on source/contract changes; serve `dist` separately.
`npx tsx render.ts --page cockpit --state market-pressure` sets the entry page
while still exporting all three linked states. Unknown pages/states fail.

Open `dist/index.html` or serve the complete `dist` folder. Publication remains
fully static. The legacy root `index.html` is retained as a visual prototype;
it is no longer copied over the data-driven output.

## Rendering inputs

- `src/pages/cockpit/index.hbs`: whole-page rendering template.
- `src/molecules/status-row/v1/index.tsx`: React status row.
- `src/atoms/status-value/v1/index.hbs`: inline value used by the row.
- `src/organisms/strategy-card/v1/index.hbs`: replaceable child RFA.
- `src/organisms/trend/v1/index.hbs`: replaceable nested RFA.
- `src/pages/cockpit/data/default.json`: complete default rendering DTO.
- Other JSON files in that directory: overrides; objects merge, arrays replace.
- `contracts/cockpit-page.schema.json`: explicit JSON Schema Draft 7 contract.
- `src/pages/cockpit/story.json`: preview state labels, outside the RFA input.

All resolved states are validated before output. Required fields, types and
numeric bounds fail the build; invalid JSON is not silently ignored. Targeted
checks also reject duplicate strategy identities and dangling detail targets.
This is not a general business-consistency solver. Raw SVG/HTML data is not
accepted in this first contract; templates escape ordinary strings.

The preview navigation is injected by Storybook tooling, outside the RFA, and
links to generated states. It does not pretend to process IFA events. Range and
sort chips are display-only in this RFA slice. The fixtures are illustrative
presentation snapshots; financial strings and aggregates are not a final
backend domain model.

## Exported artifacts

```text
dist/index.html                          Entry into the stories
dist/cockpit/<state>.html                Static mock-backed preview
             assets/cockpit.rfa.js       Browser Page registration
             assets/<level>/...          Browser child registrations
             registrations.json          Ordered record and script paths
             cockpit.rfa.json            Composer Page RFA registration
             <level>/...                 Composer child RFA registrations
             story.json                  Preview state manifest
             mocks/<state>.json          Resolved rendering input
             mocks/<state>.page.json     Composer Page registration example
             contracts/cockpit-page.schema.json
             contracts/consumer-contract.json
             contracts/cockpit-visual.contract.json
```

The build parses Handlebars and the [supported TSX subset](../frontend-tooling/README.md) and emits engine-free JavaScript.
Storybook loads its shared host from `/runtime/protopipe-abi.js`. For browser rendering load the scripts
relative to `cockpit/registrations.json` in list order. Call
`window.protopipeAbi.renderTemplate('p_cockpit_v1', data)`. Static previews
already contain the HTML and need no scripts. The artifact repository delivers
RFA records and registration scripts through the component archive.

In a dedicated Composer environment post each JSON body identified by
`registrations[].record` to `POST /config/rfas` in order, then register the
selected `<state>.page.json` through `POST /config/pages`.
The Page example binds its `data` entry as a static value, which becomes
`context.data`. Examples have no `interaction` configuration.
Asset URLs are relative to the page; integration hosting must also serve the
exported `assets` directory at the matching location.

The consumer export references the schema and fixture examples and explicitly
states `providerVerified: false` and `transport: null`. It specifies data needed
by the frontend, not an implemented HTTP endpoint, Pact verification or async
event contract. Provider API mapping and verification are a later step.

## Verification boundary

`npm test` checks deterministic distinct states, invalid inputs, escaping,
server execution with the include ABI, browser ABI parity and export links/configs.
The architecture implementation check also exercised the artifact through the
Composer reference JavaScript runtime at revision `a295d26` and checked static
navigation in Chromium. This is not a full Rust/Deno service integration test.
The Compose profile requires Podman; its execution was not available in this
Cloud environment.


## Playwright and visual contracts

`npm test` runs the fast Node tests. `npm run test:browser` builds the static
output, starts its own loopback test server, and runs the checked-in Playwright
suite on desktop (1440 × 1000) and mobile (390 × 844). `npm run test:all` runs both.
For native execution, install Chromium with `npx playwright install chromium`
(and OS dependencies as required), or explicitly set
`PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to an existing compatible browser.
The test server uses port 4173; `COCKPIT_TEST_PORT` can override it. It terminates
when the runner finishes and is not a user-facing preview service.

The `frontend` Compose profile includes the matching Playwright browser image,
so it runs Node tests and the browser suite through the same command in CI.
No separate browser installation is needed in that container.

`contracts/cockpit-visual.contract.json` declares layout invariants separately
from CSS: containment, no horizontal overflow, minimum typography/padding,
responsive sidebar placement, and 44px preview link targets. The browser tests
check every state and deliberately weaken card padding to verify that the
contract detects parent-level overrides. This is a narrow first contract format,
not a universal layout DSL or an automated inheritance mechanism.

Each state attaches a viewport screenshot for review. Screenshots and failure
traces appear in the Playwright report; open it with `npx playwright show-report`.
Reports and results are gitignored and uploaded by CI. They are diagnostic
artifacts, not approved screenshot regression baselines.

See [ADR 0010](../../doc/adr/0010-use-playwright-for-browser-and-visual-contract-tests.md).

## Visual reference: published Cockpit in Action

The design reference is the [published pitch slide](https://protopipe.github.io/noesis/pitch/presentation/#/cockpit-in-action),
whose iframe loads `../assets/mockups/ProtopipeCockpit.html#overview`.
The published mockup inspected for this restoration has SHA-256
`94c978dc022a484426eabb880f6a61049248d8f6739cd758c6abc2b166b1f839`.

The RFA reuses its green/red palette, grid background, rounded panels, compact
financial instruments, four-quadrant signal matrix, two-column strategy grid
and detail sidebar. The default fixture restores four financial instruments
and five strategies. The compact pitch overview is explicit via `pitch-overview`
on the root element, so it does not depend on a URL fragment and hides the hero
just like the presentation. Preview state navigation remains outside the RFA.
The logo is the real Noesis small SVG copied locally; there is no external asset
request or placeholder logo.

Charts are rendered from validated path/marker data through an internal pure
trend template. Neither arbitrary SVG/HTML input nor the prototype's imperative
DOM scripts are used. Financial markers include their explanatory titles.
The page remains one RFA; trend and strategy-card templates are implementation
details rather than independently replaceable artifacts.

Visual contract revision 2 records the reference palette and column layouts.
The sidebar moves below the grid at 1180px, matching the pitch; strategy cards
become one column at 900px. Additional narrow-screen rules preserve readable
cards without horizontal overflow. Browser tests cover those breakpoints and
assert the restored default composition, charts, and actual logo. Screenshots
were compared with the published mockup at the same desktop viewport; this is
visual review evidence, not a claim of pixel-identical output. The Storybook
navigation and noninteractive RFA controls are intentional adaptations.


## Example consumer and discovery

This service was renamed from `cockpit` to `examplefrontendapplication` to keep
the reference application separate from Storybook. Its compiler now comes from
`@protopipe/frontend-tooling`; application fixture/schema/export behavior stays
here. The root npm workspace installs the local package.

The build emits `dist/catalog.manifest.json` with one deployable Page RFA, three
state inputs/previews, contract paths and four child template references.
`<state>.rfa.html` is the clean RFA output used in Storybook's iframe; the earlier
`<state>.html` retains standalone preview navigation.

The Storybook service consumes this built manifest, not these templates. The
example owns its component tests, while generic tooling and Storybook tests live
in root `tests/`. A separate repository can eventually consume a published build
package; package/CLI distribution is not part of this first extraction.

## Complete distributable artifact

Run `npm run build:artifact --workspace=@protopipe/examplefrontendapplication`
from the workspace root (optional final argument: output directory). The command
prints one `.tgz` path per Page and child RFA under `.build/packages` by default. Set
`PROTOPIPE_RELEASE_VERSION` to a positive integer for a release. Snapshot builds
use the first 12 characters of the full Git commit SHA and require a clean worktree.
Each manifest identifies one RFA and its owned files with SHA-256 checksums.
Keep component rules in `index.css` beside the component template or TSX file.
Cockpit layout lives in `src/pages/cockpit/index.css` and shared rules in
`src/pages/cockpit/shared.css`. Register new stylesheets in `cockpitStyles()`
in `src/build/cockpit.ts` in cascade order.

The Page keeps its CSS embedded and marks `embeddedStyles: true`; its separately
published CSS is available to other consumers. Page and child packages are
published independently and the Page refers to versioned child IDs. CDN paths
follow the asset type and full component ID. See the artifact repository guide
for the URL layout.

## Check design contracts during the preview build

Pass a contract source with `--design-contract CLASS=FILE`. The class identifies
the component root and matches the name in the contract's `Design of` header.
Repeat the flag for additional contracts. Use `--design-root CLASS` for a
component boundary without a contract. The file path is relative to the
application workspace when invoking the command below.

```text
Design of "card"
  padding at least 16px
```

Save this example to a file that the build can read.

```sh
npm run build --workspace=@protopipe/examplefrontendapplication -- --design-contract card=path/to/card.contract
```

The build checks all Cockpit scenarios at the desktop and mobile viewports
before exporting the prepared HTML. Failed assertions exit with an error and
identify the view and component. The checked build requires Playwright
Chromium. `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` can select an existing browser.
The artifact repository packaging command currently uses its existing pipeline.
