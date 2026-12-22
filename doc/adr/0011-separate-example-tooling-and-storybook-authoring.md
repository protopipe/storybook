# ADR 0011: Separate the Example Application, Frontend Tooling and Storybook

## Status

Accepted for the first catalog/authoring slice; advanced capabilities remain open.

## Context

The Cockpit prototype is a reference application, not the Storybook product.
Build tooling must gradually become reusable by an independent frontend repo.
Framework/Storybook tests should not be confused with component-owned scenarios
and visual contracts. The existing `services/storybook` directory contained the
Rust scaffold example rather than a catalog.

## Decision

Rename `services/cockpit` to `services/examplefrontendapplication`. Extract the
technology-specific pure compiler into the private workspace package at
`services/frontend-tooling`. Keep application schemas, fixtures, templates and
component tests with the example. Place independent tooling tests in root
`tests/framework` and Storybook/catalog integration checks in `tests/storybook`.
The root npm workspace/lockfile provides the common install and test entrypoint.

Preserve the Rust scaffold service under `services/rust-example`. Use
`services/storybook` for the real catalog and authoring service. Discover built
applications through explicit version-1 `catalog.manifest.json` files in configured
trusted directories. Storybook imports no example source and does not execute
RFA code on the authoring server. Initial discovery exposes one Page RFA; its
internal Handlebars templates are references, not independently deployable RFAs.

Implement the shared authoring write path as a small Node HTTP service with
file-backed immutable revisions. Stories are ordered selections of static states.
Initial Labs pin one Page state and its Composer-compatible data-override
experiment. Store copied build dependencies with file hashes, separate from the
example's current build. Shared links select a specific revision; browser-session
activation and the Lab banner remain Storybook concerns. Source rebuilds or new
revisions must not mutate existing links. Unavailable snapshot dependencies
produce the agreed unavailable view, with no automatic default fallback.

## Consequences

The native service is a first authoring implementation, not a production identity
or authorization system. Artifact playback remains static; exporting the whole
catalog/authoring store for standalone static hosting remains future work.
Full-application snapshots simplify reproducibility but use extra storage and
hash-check work. Retention/GC policy is not selected.

A generic published CLI, external artifact registry, multi-experiment editing,
independent child substitution and IFA event playback are not implied. They can
be developed against the example consumer. ProtoCatalog remains the federating
cross-component knowledge view rather than being duplicated by this frontend
catalog. No production Composer or backend is contacted.
