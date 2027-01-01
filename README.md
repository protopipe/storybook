# Protopipe Storybook

Frontend/UX catalog and authoring workspace, with an independently built example
frontend application and a first reusable RFA compiler.

See [RFAs and framework modules](doc/rfas-and-framework-modules.md) to decide
when to share a component and when to publish a Page alone.

For UX planning, see [Getting started with design contracts](doc/design-contracts-getting-started.md).
This guide describes a proposed workflow under discussion.

## Start from the repository root

```sh
npm ci
npm run build
npm start
```

Open `http://localhost:3000` when running locally. The catalog discovers the
example build, previews its Cockpit page states, and lets users save stories
and Labs. `HOST`, `PORT` and `STORYBOOK_DATA_DIR` configure the authoring service.

Run all checks:

```sh
npm run typecheck
npm test
npx playwright install chromium
npm run test:bdd
npm run test:browser
```

Use `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to select an existing compatible
Chromium. The common container entrypoints are:

```sh
podman-compose -f compose.yaml --profile frontend run --rm test-frontend
podman-compose -f compose.yaml --profile storybook up storybook
```

The `storybook` profile preserves authored data in the `storybook-data` volume.
The `frontend` test profile uses isolated temporary data. Do not run package
installation concurrently in these two profiles, which share the dependency
volume. This environment has not executed the container profiles.

## Repository boundaries

| Directory | Responsibility |
| --- | --- |
| `services/examplefrontendapplication/` | Reference consumer: Cockpit templates, fixtures, component-owned contracts and tests |
| `services/frontend-tooling/` | Reusable RFA compiler and deterministic component packaging |
| `services/artifact-repository/` | Offline YAML-indexed static artifact repository generator |
| `services/storybook/` | Artifact discovery, catalog/preview UI, persistent Story/Lab authoring and immutable snapshots |
| `tests/framework/` | Tooling tests independent of Cockpit |
| `tests/storybook/` | Catalog, authoring, persistence and browser integration tests |
| `tests/bdd/`, `tests/load/` | Cucumber.js acceptance features and read-only Storybook load checks |
| `doc/arc42/`, `doc/adr/` | Architecture responsibilities and decisions |

The root npm workspace and lockfile are authoritative. Discovery reads published
`catalog.manifest.json` files, not component source code. Static package/repository generation is available; external publication, registry installation and an IFA runtime remain future work.

See [Storybook service](services/storybook/README.md),
[tooling](services/frontend-tooling/README.md),
[example application](services/examplefrontendapplication/README.md), and
[architecture](doc/arc42/README.md).


The maintained workspace is TypeScript. `npm run test:all` runs strict type
checking, Node tests, Cucumber.js acceptance features and Playwright. Generated
RFA/browser artifacts remain JavaScript. The Rust scaffold and Cargo runner have
been removed; no Rust toolchain is required. See [BDD instructions](tests/bdd/README.md).


Agent entrypoint: [AGENTS.md](AGENTS.md). Feature discovery/delivery follows the
[Grill workflow](skills/grill-session/SKILL.md) and
[Astra/Luna/Sol roles](agents/roles.md). See the [skills index](skills/README.md)
for provenance and TypeScript-specific verification.

## Build distributable artifacts

```sh
npm run build:artifact
npm run build:repository
```

The first command packages the whole Cockpit; the second also generates a
Pages-ready repository in `services/artifact-repository/.build/public`.
The generated YAML index supports multiple IDs and immutable versions.
See [repository configuration and publication](services/artifact-repository/README.md).
These commands generate local files and do not publish to GitHub.
