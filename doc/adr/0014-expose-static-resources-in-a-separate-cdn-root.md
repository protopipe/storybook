# ADR 0014: Expose static resources in a separate CDN root

## Status

Accepted for additive direct resource publication, extending ADR 0013.

## Context

Component archives alone cannot serve browser resources directly. The user
requested CDN access in a logically separate root folder and authorized merging
into the default branch and publication through GitHub Pages.

## Decision

Generate sibling `packages/` and `cdn/` directories. Keep archives intact;
project only manifest-declared CSS, compiled JavaScript and images into
`cdn/<atomic-level>/<artifact-id>/<version>/<original-package-path>`. Preserve
bytes and directory layout and percent-encode URL path segments. Index entries
list source path, kind, relative URL, SHA-256 and size. A separate landing-page
section lists direct resources. This describes availability, not loading order.
Embedded Cockpit CSS remains embedded even though its standalone copy is available.

Only validated in-memory archive members may be written to the new staging tree;
never use tar extraction onto the host. Retain versions from their verified
archives, migrate old archive-only indexes, and reject mismatched existing CDN
metadata/files rather than silently repair published content.

Reference parsing/rewriting and arbitrary CSS/JS dependency closure are outside
this distribution feature. They remain component-build responsibilities; concrete
fixtures verify that existing supported relative references preserve their paths.
Unknown asset/reference policy remains a future build decision, not an inferred
answer to the earlier discovery question.

Use the shared Compose `artifacts` profile for publication builds. A serialized
GitHub Actions workflow retains generated output on `gh-pages`, seeds future
builds from that branch and deploys the completed output using official Pages
actions. The default source branch remains `main`. No force push or version
cleanup is part of this workflow.

## Consequences

Browsers can retrieve resource bytes under a GitHub Pages project prefix without
unpacking archives. Sources, contracts, fixtures and templates remain available
in the full package, not the CDN projection. This extends ADR 0013's archive-only
publication boundary; selective static projection is now intentional. The prior
limits, staging behavior and single-writer constraint remain. Live deployment
requires repository Pages/Actions permissions and is verified separately.
