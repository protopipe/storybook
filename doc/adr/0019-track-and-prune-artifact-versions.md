# ADR 0019 — Track and prune published artifact versions

## Status

Proposed.

## Decision

Publish Git-SHA snapshots for pushes to branches in the source repository.
Record each publishing branch in the repository index. An identical snapshot
published by several branches is stored once and records each publisher.
Keep every published snapshot of a branch while that branch exists.

During publication and maintenance, reconcile tracked branches against the
remote head list. Remove a tracked snapshot when its last branch disappears.
Retain releases and artifacts published before branch tracking. Provide a
manual Pages workflow that previews or removes explicitly listed artifact
ID/version pairs, including releases. Reject unknown pairs before changing
repository output.

Generate the index, archives and CDN files together from the surviving entries.
Use the same serialized Pages workflow for publishing and pruning.

## Consequences

This extends the retention rules in ADRs 0013 and 0014. Removing a version
can break consumers that still pin it. Operators check active experiments,
Pages and Labs before removing a version or deleting a branch. Cleanup changes
the current Pages tree. Older Git commits still contain their published files.
