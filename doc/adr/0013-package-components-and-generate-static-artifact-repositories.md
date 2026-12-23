# ADR 0013: Package components and generate static artifact repositories

## Status

Accepted for the initial whole-Cockpit package and offline repository slice.

## Context

The existing Cockpit build exports one Page RFA and static states. Distribution
needs all component files rather than only the compiled RFA source. GitHub Pages
can expose multiple package versions through a static index, analogous to a Helm
repository, without operating a registry service.

## Decision

Frontend tooling defines `artifact.manifest.json` schema version 1 with a concrete
ID/version, RFA kind, Atomic level, executable main and categorized file inventory
with SHA-256 checksums. The default package version hashes its full definition
and contents. Deterministic `.tgz` archives use the maintained Node `tar` library
with sorted members and normalized metadata. No remote artifact is executed or
extracted during repository generation. Explicit package versions are supported;
the repository enforces immutable ID/version content.

Package the current whole Cockpit first, preserving runtime rendering. Include
its compiled runtime, templates/TS, images, contracts, stubs and previews. Its
CSS inspection copy is marked embedded because runtime CSS remains inline.
This does not establish independent child substitution or generic aggregation.
The existing RFA source digest remains separate from the complete bundle version.

A separate TypeScript service/tool under `services/artifact-repository` reads a
YAML package list using the `yaml` library and produces static `index.yaml`,
relative archives, a download page and `.nojekyll`. Use a Protopipe schema rather
than pretend the packages are Helm charts. Retain and validate previous indexed
versions, reject conflicts, and stage complete output before replacement.
Publication to GitHub Pages remains an external deployment step.

## Consequences

One index supports multiple applications/components and versions without an
installation namespace rewrite. Old versions survive incremental generation only
when prior output is supplied. There is no resolver/installer, automatic garbage
collection, signature/trust mechanism, source-only build portability guarantee,
or live publication in this slice. The generator holds packages in memory and
requires serialized writers. Independent component extraction, final Page
optimization and general Lab replacement remain later features.

See [delivery design](../grill/artifact-delivery-design.md),
[deployment](../arc42/07-deployment-view.md) and
[generator usage](../../services/artifact-repository/README.md).
