# Cockpit package and static repository — delivery design

Scope authorized by the user: package the current whole Cockpit Page, then build
an offline repository generator under `services/` using the Helm static-repository
pattern. No child extraction, generic aggregation engine, Lab interpreter or live
publication is included. All three Amigos confirmed the narrowed scope and
verification approach; Development requested explicit entrypoint roles, immutable
version retention, safe archives and staged publication.

## First feature: component artifact packaging

Branch: `feature/component-artifact-packaging`; base `origin/main` at
`65ba97763a2e69eef00e25da1d1b149343ec1fb8` (unchanged).
Feature: `tests/bdd/features/component-artifact-packaging.feature`.

Shared frontend tooling owns a versioned manifest and deterministic `.tgz`
packager using the maintained Node `tar` library. A manifest identifies an RFA,
Atomic level, main executable template, categorized files and per-file SHA-256.
Content-derived package versions include every packaged file, not only compiled
RFA source. Directory inputs must be regular files with normalized relative paths;
symlinks and path traversal are rejected. Archive order, mtime, modes and owners
are fixed. Consumers can inspect the archive without executing templates.

Cockpit produces a clean package staging tree from its existing build output,
source templates/TS and contract files. Its current inline CSS is additionally
exported as an inspectable stylesheet, marked `embedded` in metadata; the RFA
retains its inline stylesheet in this slice to preserve its standalone rendering.
No generic CSS extraction/reordering/minification guarantee is claimed. Executable
entries and supporting sources are distinct. Existing build/preview paths remain
unchanged. Package output lives outside the catalog build root so Lab snapshots
do not recursively copy archives. The main RFA registry version remains its
existing source digest; the enclosing package version covers the complete bundle.

## Second feature: static artifact repository

Use a separate stacked feature branch after the first feature checkpoint, with
only its own new acceptance feature. A TypeScript CLI under
`services/artifact-repository` reads a YAML list of package archive paths relative
to the configuration. It validates each archive's paths, manifest and hashes,
then emits `index.yaml`, relative archive URLs, a small `index.html` and `.nojekyll`.
This is a Protopipe index, not a Helm chart format or a Composer runtime.

A rebuild retains all previously indexed packages, checks their integrity and
rejects changed content for an existing ID/version. Identical republishing is
idempotent. Validate all inputs before staging; replace output with a completed
sibling staging directory, restoring its prior directory on swap failure. One
writer per destination is supported; concurrent generators are rejected by a
sibling lock. A killed process may leave a lock/staging directory requiring
operator cleanup; do not claim a transactional storage service. Package validation
is bounded and never extracts archive entries to the host filesystem.

## Verification

Cucumber executes complete Cockpit packaging, required-file failure and bytewise
repeatability. Repository examples cover multiple IDs/versions, subpath-safe
static retrieval, retained versions, conflicts and unchanged output on error.
Node checks target unsafe paths, symlinks, archive tampering and metadata errors.
Strict TypeScript and the existing Playwright suite guard integration and Cockpit
visual/resource regressions. Native checks run here; Compose remains the common
CI entrypoint. No load-serving API changes: k6 is not applicable to offline batch
operations. Report elapsed time/size for three sequential Cockpit packaging and
repository generations on this environment, with no invented latency SLA.
Functional thresholds: every declared file hash matches, repeated archive bytes
match, no indexed version changes, all focused scenarios and regressions pass.
Independent Sol review is required after implementation.
