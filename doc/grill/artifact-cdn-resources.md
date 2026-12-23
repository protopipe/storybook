# Direct CDN resources alongside component archives

- Story: As a frontend developer, I want direct versioned static resource URLs
  beside component archives so that resources can be loaded without unpacking.
- Branch: `feature/artifact-cdn-resources`.
- Base ref: `feature/static-artifact-repository`.
- Base SHA: `72271c1b27e51669aeee6637ad8fb103635b410d`.
- Target feature: `tests/bdd/features/artifact-cdn-resources.feature`.
- User decisions: retain `.tgz` packages and add a separate root folder for
  logical separation of static CDN contents. The user subsequently authorized merging into the default branch and GitHub Pages publication.
- Phase: Delivery; narrowed Discovery and Design approved by all three Amigos.

## Proposed design

Emit sibling `packages/` and `cdn/` directories in the generated repository.
CDN paths preserve each manifest file path below
`cdn/<atomic-level>/<artifact-id>/<version>/`, without installation namespaces
or content rewriting. YAML index entries list resource kinds, original paths,
relative encoded URLs, checksums and sizes. A separate HTML section lists CDN
resources. Compiled JavaScript, CSS and images are initial public resources;
TS, contracts, stubs and source templates remain in downloadable archives.
The CDN list describes availability, not a browser loading order. Cockpit CSS
remains embedded; its standalone copy does not imply a second required load.

Refactor archive validation to expose only verified manifest bytes to the
repository generator, retaining the existing inspector API as a wrapper.
Generate into a fresh staging directory, never extract archive members directly
into the host filesystem. Retained versions regenerate from their validated
archives; existing indexed resources must match declared metadata and bytes.
Old indexes without a resources list can be upgraded from their archives.
All publication continues through the existing serialized directory swap.

## Independent review and open behavior

Product confirmed the value/split and asked about optional versus simultaneous
output. User clarification of a separate root folder supports simultaneous
`packages/` and `cdn/`; no toggle is required for this increment.
Development and Testing raised dependency-reference analysis. The delivered
scope was then explicitly narrowed and all three roles approved it: project
validated manifest-declared CSS/JS/images without parsing or rewriting references.
The unanswered policy for unknown asset references remains deferred to the
component-build feature; no answer was inferred from elapsed time. Valid relative
references between published files are covered by concrete fixtures.

## Verification and publication

- Strict TypeScript and 16 Node checks passed.
- Focused CDN acceptance: 5 scenarios / 29 steps passed.
- `npm run build:repository` produced the actual Cockpit repository with both
  root folders; the current fixture contains 8 directly published resources.
- Independent Sol approved the code and workflow, identifying initial Pages
  enablement as an operational prerequisite. The workflow now explicitly
  attempts enablement with its Pages-write token; if repository policy disallows
  this, an administrator must select GitHub Actions in Pages settings.
- Direct Pages creation with the available integration token returned HTTP 403
  (`Resource not accessible by integration`). Repository metadata reports admin
  access, but that token lacks the specific Pages API capability.
- Combined acceptance passed: 19 scenarios / 117 steps. Workflow and Compose YAML
  parsed successfully. Remote CI, merging and deployment verification remain
  pending until recorded below. No successful deployment is claimed yet.

The new API returns only validated in-memory archive members; it does not execute
remote code or invoke tar extraction on the host. The distribution code writes
only its resource allowlist into the generated staging directory. Existing
archive inspection callers keep their original return type.
