# 07 Deployment and Build View

Status: target deployment separation; frontend pipeline and Lab persistence
mechanisms still require implementation.

## 7.1 Where things are built and executed

| Output/activity | Built or prepared where | Executed/served where |
| --- | --- | --- |
| RFA/IFA artifacts, CSS/JS/assets | Component project through local/CI build adapter | Composer in production; compatible browser adapter in static stories |
| Static page states and story package | Storybook build orchestration locally/CI | Static host, e.g. GitHub Pages, and visitor's browser |
| Scenario fixtures and mock behavior | Versioned with scenarios; packaged by build | Local/CI runner or published browser simulator |
| Contract candidates and verification reports | Scenario export and CI | Backend provider verification and review tooling |
| Lab revision and default baseline references | Storybook authoring/persistence/publication path | Storybook runtime; storage technology open |
| Composer and real transport dependencies | Platform repositories and isolated test setup | Local/CI integration or dedicated preview environment |
| Production pages and experiments | Platform deployment tooling | Production Composer/Operator/Message Bridge, separate from Storybook |

## 7.2 Static hosting limits

Static hosting serves published files; it does not provide a shared mutable Lab
database. Persisting new Lab revisions for all users therefore requires either
publishing immutable configuration files through a build/write workflow or an
external persistence API. The choice remains open. A static read/playback path
is compatible with a separate authoring/write path.

Only already-published immutable Lab data can be activated from its deeplink.
The default baseline is an explicit published representation of the current
production-default configuration; how it is synchronized and how freshness is
shown remain open. Static hosting must not implicitly read production secrets
or require direct access to production runtime services.

## 7.3 Artifact lifecycle and cleanup

Pin review dependencies to immutable identities, including mock data and
corporate identity. Snapshot tags must resolve to an immutable build identity.
Cleanup may remove old Labs or dependencies; availability checks must detect
missing dependencies and display the agreed unavailable-Lab view. No promise
of indefinite retention is made. Exact retention policies, registry integration
and cleanup ownership are unresolved.

No production deployment is performed by opening a story or activating a Lab.


## 7.4 First authoring deployment

The root npm workspace builds the example application and validates its manifest.
`npm start` runs the Storybook Node service. Its plain browser assets and pinned
preview HTML are static; the write/read API stores shared records under
`STORYBOOK_DATA_DIR` (default `services/storybook/.data`). The Compose `storybook`
profile binds port 3000 and preserves data in a named volume.

The `frontend` test profile runs root Node and Playwright suites through
`test-frontend`, using isolated test persistence. Tests do not write real authored
Labs. A native restart preserves records; the test server deletes its temporary
store. A standalone GitHub Pages export for saved catalog/Lab records is not yet
implemented, and the authoring API has no production identity/access control.


## 7.5 TypeScript runtime and acceptance pipeline

Maintained sources use TypeScript. Node development/startup uses `tsx`; the
Storybook browser entrypoint is compiled by `tsc` into the service `.build`
directory. Example build tooling emits JavaScript RFA and ABI artifacts.
The `frontend` Compose profile runs type checking, Node tests, Cucumber.js and
Playwright. `test-bdd` in the `test`/`ci` profiles runs the Cucumber acceptance
suite without a Rust toolchain. The load profile checks the actual Storybook
catalog through k6, with no WireMock or Rust demo dependency.

## Complete component packages and static repository

The authorized first slice packages the existing whole Cockpit Page; internal
partials are not independently deployable yet. Executable RFA output, source
TS/templates, stylesheet, images, contracts, scenario inputs and previews are
inventoried with checksums. The complete package version covers all these inputs,
separately from the existing RFA source digest. Inline CSS remains in the RFA;
the packaged CSS copy is inspection input, not an additional required stylesheet.

The offline `services/artifact-repository` generator exposes multiple package IDs and
versions through a static YAML index and relative archive links suitable for
GitHub Pages project paths. It does not implement Helm's chart format or perform
live publication. See [delivery design](../grill/artifact-delivery-design.md)
for ownership, validation, staging and verification criteria.

The implementation and operational limits are recorded in [ADR 0013](../adr/0013-package-components-and-generate-static-artifact-repositories.md) and the [generator README](../../services/artifact-repository/README.md). `npm run build:repository` builds the Cockpit package and generates a local Pages-ready output; it does not publish externally.

### Direct resources and Pages deployment

The repository generator exposes new component CSS and JavaScript as
`cdn/css/<versioned-id>.css` and `cdn/js/<versioned-id>.js`. Images, fonts and
other media live below `cdn/<asset-type>/<versioned-id>/`. Existing packages
retain their original `cdn/<level>/<id>/<version>/<path>` layout. Index URLs are
relative and encoded while filesystem paths retain their original characters.
Resource bytes and checksums are verified. The build owns reference correctness.
See [ADR 0017](../adr/0017-address-cdn-resources-by-component-id.md).

The Pages workflow uses the shared `artifacts` Compose profile and retains prior
published versions on `gh-pages` before deploying through GitHub Actions. Source
changes merge into `main`; the storage branch is generated and updated without
force pushes. CDN metadata and published bytes are verified before regeneration.

## Independent component publication

The design in [ADR 0016](../adr/0016-publish-immutable-component-rfas.md)
keeps the Page as the delivery boundary and publishes one archive per RFA.
The Cockpit pipeline builds its Page and both Organisms from one revision.
The compiler resolves template source names to published IDs while preserving
include boundaries. Release builds share a pipeline version. Snapshot
builds record the repository and full commit SHA and use its short form
in artifact IDs. The repository retains published versions and rejects
conflicting content for immutable identities.

Verify that a release publishes exactly three archives and that the Page
renders when its two declared child RFAs are registered. Verify that two
builds with the same inputs produce identical bytes, and that a subsequent
release publishes new IDs without changing retained archive bytes.

### Artifact retention

The Pages workflow publishes branch snapshots and reconciles publishers against
remote branch refs. Snapshot ownership is held in `index.yaml` so identical
archives can be shared across branches. A manual run can preview or apply
removal of exact artifact versions. The generator verifies retained input
and stages one complete Pages tree for every applied operation.
See [ADR 0019](../adr/0019-track-and-prune-artifact-versions.md).
