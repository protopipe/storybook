# Storybook acceptance specifications

Cucumber.js runs executable Gherkin features with TypeScript step definitions.
The Rust scaffold runner has been removed. Features describe responsibilities
and observable outcomes; steps interact with the real Storybook HTTP service,
or with a real browser for `@browser` scenarios. Tooling scenarios use the public
compiler API of the workspace package.

From the repository root:

```sh
npm ci
npm run test:bdd
npm run test:bdd -- --tags '@api'
npm run test:bdd -- --tags '@tooling'
npm run test:bdd -- --dry-run
npm run test:bdd -- --profile focused tests/bdd/features/storybook/labs.feature
```

The default includes browser scenarios. Install Chromium through Playwright or
select an existing browser with `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`. The
version-matched Compose environment already contains it:

```sh
podman-compose -f compose.yaml --profile test run --rm test-bdd
```

`npm run test:all` and the `frontend` Compose profile include type checking,
Node tests, Cucumber and Playwright. CI uses the same entrypoints. Reports go to
`reports/cucumber.json`; failed browser scenarios attach a screenshot.

## Structure and isolation

- `features/`: domain-oriented features grouped by bounded context.
- `steps/`: concrete typed step definitions, without catch-all placeholder steps.
- `support/world.ts`: isolated service, published fixture and persistence per
  scenario, plus a browser only when a step requires it.
- `run.ts`: ensures the report directory exists and forwards CLI arguments.

`@WIP`/`@wip` scenarios are excluded by default. Use `npm run test:bdd -- --profile wip` to run them intentionally. Undefined or pending steps fail a normal Cucumber run.
Tests use only their own `.test-data` directories and never clear authored Labs.
The clean-up Given removes test-owned files to model artifact retention behavior.

BDD specifies acceptance behavior; Playwright's dedicated suite remains the
place for detailed visual contracts and responsive browser checks. These roles
complement each other rather than making the scenario format a template ABI.


For a single file, use `--profile focused <path>` or
`--profile wip-focused <path>`. The ordinary default/WIP profiles specify suite
paths; Cucumber 13 merges those with positional CLI paths. The focused profiles
omit configured paths so the supplied file is the complete selection. Inspect
scenario counts; a dry run skips execution and only checks parsing/bindings.
