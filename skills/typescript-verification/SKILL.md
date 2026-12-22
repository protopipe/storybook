---
name: typescript-verification
description: Verify Storybook/tooling changes using the strict TypeScript, Cucumber.js and Playwright workspace and its Compose profiles.
---

# TypeScript Verification

Run from the repository root. The root lockfile and workspace packages are
canonical; use `npm ci` when dependencies need installation.

| Check | Command |
| --- | --- |
| Types | `npm run typecheck` |
| Build | `npm run build` |
| Node checks | `npm test` |
| Acceptance | `npm run test:bdd` |
| Specific feature | `npm run test:bdd -- --profile focused tests/bdd/features/storybook/labs.feature` |
| WIP feature | `npm run test:bdd -- --profile wip-focused tests/bdd/features/storybook/labs.feature` |
| Gherkin/binding dry run | `npm run test:bdd -- --dry-run` |
| Browser/visual | `npm run test:browser` |
| Focused browser file | `npm run test:browser -- tests/storybook/workspace.spec.ts` |
| Complete suite | `npm run test:all` |

`test:bdd` and the Playwright web server build required outputs. A dry run does
not execute behavior. Inspect scenario/step counts and skips; do not present
zero matched tests as a successful feature check. `@WIP`/`@wip` are excluded from
the default Cucumber profile; `--profile wip` explicitly selects unfinished work across the configured suite.
Use `focused` or `wip-focused` with an explicit feature path: the ordinary
profiles contain default paths, which this Cucumber version merges with CLI paths.

For browsers, use the pinned Playwright Chromium, or set
`PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` explicitly to a compatible installed
browser. Do not hard-code the Cloud computer's `/usr/bin/chromium` in the project
configuration. Keep the Playwright package/container versions aligned.

Common local/CI commands:

```sh
podman-compose -f compose.yaml --profile frontend run --rm test-frontend
podman-compose -f compose.yaml --profile test run --rm test-bdd
podman-compose -f compose.yaml --profile load up --abort-on-container-exit --exit-code-from test-load
```

The load test is a read-only catalog smoke check; use additional workloads for
feature-specific performance targets. Do not report container/k6 results if
those runtimes were unavailable. Native checks provide narrower evidence.

Preserve authored data. Tests use isolated `.test-data`; normal authoring uses
`STORYBOOK_DATA_DIR`. Do not clear `.data` or the `storybook-data` volume to make
a test pass. Existing npm dependency volumes are shared: avoid concurrent
installation from authoring and test profiles.

Framework tests live under `tests/framework`, Storybook checks under
`tests/storybook`, acceptance features under `tests/bdd`, and component-specific
checks with `services/examplefrontendapplication`. Extend the relevant layer;
do not copy component fixtures into framework expectations unnecessarily.

Reports: `reports/cucumber.json`, `playwright-report/`, and `test-results/`.
Screenshots are review/debug evidence unless a reviewed baseline comparison is
actually configured. Do not auto-accept changed baselines to hide a regression.
