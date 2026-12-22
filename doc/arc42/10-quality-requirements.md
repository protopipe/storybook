# 10 Quality Requirements and Verification

Status: verification strategy; the checks below are requirements for delivery,
not a report that a full scenario toolchain already passes.

## 10.1 Test and simulation responsibilities

| Layer | What runs | Dependencies | What it proves / does not prove |
| --- | --- | --- | --- |
| Component | Deterministic render and IFA event-sequence tests | Explicit fixtures, fake host capabilities | Component behavior; not transport/provider correctness |
| Composition | Organism/page scenarios with several IFAs | Scenario runner and simulated provider | Coherent shared reactions and declared transitions; not real backend rules |
| Static export | Built HTML/JS loaded by a browser, story actions/navigation | Static server, published fixtures | Export works without Composer/backend; not production transport |
| ABI compatibility | Same artifacts/inputs and replacement cases in browser adapter and dedicated Composer | Isolated Composer; shared fixtures | Equivalent render/include/namespace semantics; not identical host code |
| Transport integration | Real bridge publish, worker processing and eventually reply/polling paths | Message Bridge, broker, mock worker/provider | Transport behavior for implemented paths; not domain truth |
| Provider verification | Actual provider against exported consumer expectations | Backend provider and agreed contract tooling | Provider satisfies those expectations; not complete domain correctness |
| Lab | Revision activation, isolation, banner, leaving and unavailable links | Published configs/artifacts; persistence adapter for writes | Reproducible selection and explicit failure, not production rollout approval |

## 10.2 Required scenarios

- A component renders differently for meaningfully different declared states.
- Reused child scenarios execute independently and in a coherent page scenario.
- One backend event updates all subscribed components as described, including
  explicit pending states; no implicit shared-state shortcut is introduced.
- Expected events include correlation, required payload and declared failures.
- The same compiled artifact renders under the real Composer contract; exact,
  indexed and subtree replacements match browser behavior.
- Static playback makes no required call to production or live backend services.
- All required helpers/assets load; a click-through story does not count as an
  IFA event-processing test unless the handler is actually executed.
- A Lab link reproduces its immutable page/artifact/mock/CI (corporate identity)
  revisions while retained. Editing does not mutate an existing revision.
- Missing Lab/dependency shows the unavailable view, with no silent substitution.
- Leaving clears Lab activation; a user without a Lab receives the explicit
  current default, unaffected by someone else's selected experiments.

## 10.3 Shift-left workflow

Use the same component adapters, scenario inputs and checks locally and in CI.
Run fast rendering/scenario tests without a real provider. Add isolated Composer
and bridge checks for the boundaries they actually verify. Export traceable
contract candidates and verify providers before claiming interoperability.
Compose remains the intended common local/CI dependency orchestration contract;
the pure Page-RFA build/test profile is implemented; event integration profiles
remain to be implemented.

Do not require an automatic solver for all possible state combinations. Authors
own coherent scenarios; targeted assertions check relationships that matter.

## 10.4 Verification performed during architecture work

The existing Cockpit `npm run build` succeeded. Hash comparison showed three
identical state HTML outputs. Isolated execution identified browser-global and
missing-helper gaps. Composer source, ADRs and BDD definitions were inspected;
full Composer/Message Bridge integration tests were not executed here.

No general-purpose contract runner, artifact discovery system, event SDK or
Lab persistence implementation has been delivered by these documentation edits.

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


## 10.5 Implemented browser and visual checks

[ADR 0010](../adr/0010-use-playwright-for-browser-and-visual-contract-tests.md)
selects Playwright for the frontend. `test/browser/cockpit.spec.ts` in the Cockpit
service checks all three states on desktop/mobile, static navigation, resource
availability, no required external services and the browser ABI adapter.
`contracts/cockpit-visual.contract.json` declares explicit layout requirements:
containment, minimum typography and padding, no horizontal overflow, responsive
sidebar arrangement and 44px preview links. A negative override test proves
that weakening the card's padding is detected. It waits for the CSS transition
rather than relying on a fixed sleep.

`npm run test:all` runs Node and browser tests. Compose profile `frontend` uses
the version-matched Playwright container and runs the same suite in CI. Browser
reports include screenshots and failure traces; pixel-baseline comparison and
general inherited constraint propagation are not yet implemented. Browser
screenshots alone are not a provider contract or a production integration test.


## 10.6 Test ownership after extraction

Root `tests/framework` builds a separate minimal frontend through the shared
compiler. Root `tests/storybook` exercises manifest discovery, immutable snapshot
persistence, HTTP authoring and shared Story/Lab browser workflows. The example
retains its data/visual tests under `services/examplefrontendapplication/test`.
Root npm scripts and Playwright configuration run these layers together.
Tests cover retained Lab revisions after source cleanup, explicit unavailable
links, independent visitor activation, leaving, saved story steps and reloads.


## 10.7 TypeScript and executable BDD

The workspace now uses strict TypeScript throughout maintained code and tests.
`npm run typecheck` checks types without emitting server code; `tsx` runs Node
entrypoints, while the browser app and ABI are compiled to JavaScript.
The Rust scaffold/Cargo runner are removed by
[ADR 0012](../adr/0012-use-typescript-and-cucumber-js-and-remove-rust-scaffold.md).

Cucumber.js reads `tests/bdd/features/**/*.feature` and typed step definitions.
Current scenarios cover independent template compilation, catalog discovery,
persistent stories after restart, immutable Lab revisions, retained previews,
cleanup failures and direct visitor activation/leaving in the browser.
Each scenario runs a real service with isolated published inputs/persistence;
no production data is touched. Detailed responsive/visual checks remain in
Playwright. See [BDD setup and tags](../../tests/bdd/README.md).
