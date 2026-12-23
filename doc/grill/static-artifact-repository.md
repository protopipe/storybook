# Static artifact repository — Grill delivery

- Story: As a frontend developer, I want to expose multiple immutable component
  artifact versions through a static YAML index so GitHub Pages can host them.
- Scope: user authorized complete delivery of the generator after Cockpit packaging.
- Branch: `feature/static-artifact-repository`.
- Base ref: `feature/component-artifact-packaging` (stacked, not main).
- Base SHA: `ebf48c138987a35c10ec5db716b747b1ed7ba7ee`.
- Feature: `tests/bdd/features/static-artifact-repository.feature` only.
- No base refresh, live publication or merge requested/performed.

Product, Development and Testing independently reviewed the four draft boundaries,
then all confirmed this narrowed two-slice delivery and verification design.
User selected Helm-like static hosting, several components per repository and a
service-folder generator; YAML serialization is a routine implementation choice.
Development required safe archive boundaries, explicit entries, retention of old
versions and staged writes. See [design](artifact-delivery-design.md) and
[ADR 0013](../adr/0013-package-components-and-generate-static-artifact-repositories.md).

First WIP example produced a real assertion failure: index contained 0 versions
instead of 3. This motivated package collection and indexed output. Subsequent
examples cover retention, immutable conflicts and bad checksums without modifying
existing output. Repository validation inspects the same immutable byte buffer
that it copies, avoiding a separate post-validation file read.

Verification and independent review results are recorded below after completion.

## Verification evidence

- Initial WIP: 1 selected scenario failed at the intended `0 !== 3` index-count
  assertion. It passed after package collection was implemented.
- Final focused repository acceptance: 4 scenarios / 23 steps passed, no WIP tags.
- Strict TypeScript passed. All 14 Node checks passed, including archive limits,
  idempotency, retained input independence, corrupt retained archives, unsafe
  output paths and writer locking.
- `npm run build:repository` generated a real Cockpit repository. The service's
  `npm run generate --workspace=@protopipe/artifact-repository -- <config> <out>`
  command also succeeded idempotently against that output.
- Sol independently approved the generator subject to passing checks and WIP
  removal. Its minor path-contract comment was addressed by documenting absolute
  archive paths as supported alongside config-relative paths.
- Three sequential complete Cockpit-package/repository builds on Node v24.22.3,
  Linux x64 / AMD EPYC 7763, each with fresh output, measured package times
  4666 / 1946 / 1074 ms and repository times 254 / 201 / 73 ms. Every archive
  contained 41 files and occupied 143297 compressed bytes. Other regression
  work ran concurrently, so these are descriptive measurements without an SLA.
  Machine-readable report: `reports/artifact-benchmark.json` (generated/ignored).
- Full first-slice browser regression run: 25 of 26 passed. One existing mobile
  Lab scenario exceeded its 30-second test budget at its final iframe assertion.
  The first retry also exceeded the separate 30-second web-server build/start
  budget. The diagnostic retry and combined acceptance results are recorded below;
  neither failed run is recorded as a pass. Production/test configuration is unchanged.

Native checks were run; container profiles and k6 were not run. No new serving
API was introduced; the workload is an offline generator. No live Pages
publication, push or merge has occurred.

## Final verification outcome

- Combined non-WIP Cucumber suite: **14 scenarios, 88 steps passed**.
- Final strict TypeScript and all **14 Node checks passed**.
- The remaining mobile Lab test passed in an isolated diagnostic run, 20.6 s
  test time / 32.6 s total. A temporary ignored config reused already-built
  outputs, set the correct root working directory, and allowed 120 s server
  startup / 60 s test budget. Its first draft had an incorrect config-relative
  working directory and was corrected before the successful run. No application
  or committed test configuration was changed to obtain this result.
- The original `test:all` command therefore remains a timeout-containing run
  (25/26 browser cases), not a claimed clean full-suite pass. All 26 browser
  behaviors passed across the initial run and the focused diagnostic retry.
- Both independent Sol reviews approved their implementation scopes; the archive
  limit finding and documentation comment were addressed.
- Generated local output: `services/artifact-repository/.build/public/index.yaml`,
  `index.html`, `.nojekyll` and the complete Cockpit archive.

Second-feature checkpoint contains only its own new acceptance feature relative
to base `ebf48c138987a35c10ec5db716b747b1ed7ba7ee`; no first-feature scenarios
were modified on the stacked branch. No remote publication was performed.
