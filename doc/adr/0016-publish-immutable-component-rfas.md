# ADR 0016 — Publish immutable component RFAs independently

## Status

Proposed for implementation.

## Decision

A Page remains the smallest frontend delivery unit. Each component in the
build is published as an independently addressable and replaceable RFA.
Page and child RFAs are compiled separately. Includes reference concrete
versioned IDs through the ABI in ADR 0015. The Composer selects replacements
during rendering.

A component ID is formed as <atomic-prefix>_<name>_<version>. Component
names must be unique within their atomic level on the shared platform.
Organizations and frameworks may encode their naming conventions in the name.

A release rebuilds the full component set owned by its CI/CD pipeline and
advances their shared release number. Separately released repositories own
their own version lifecycle. Consumers pin externally published dependencies
to concrete IDs. A snapshot uses the originating repository's short Git
commit SHA, such as o_trend_s8fa32bc419de. Record the repository and full
commit SHA as provenance. Rebuild the accepted commit to cut a release.

Published bytes are immutable for each ID. Compare full package content
digests and reject divergent publications at an existing ID, including
short SHA collisions. An identical retry is idempotent.

## Consequences

This extends the initial whole-Cockpit package in ADR 0013. It preserves
the runtime ABI from ADR 0015 and supports Composer ADRs 0003, 0004 and
0008. Full rebuilds can duplicate unchanged content across versions.
Incremental builds and artifact promotion are deferred.
