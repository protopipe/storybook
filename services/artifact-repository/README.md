# Static artifact repository generator

A TypeScript offline generator for a GitHub-Pages-ready component repository.
It follows the Helm repository pattern (an index plus downloadable versioned
archives); it does not generate Helm charts or implement the Helm index schema.
There is no server or production Composer dependency.

## Build the Cockpit repository

From the workspace root:

```sh
npm ci
npm run build:repository
```

This packages the current Cockpit, writes a YAML input list, and generates
`services/artifact-repository/.build/public/` containing:

```text
index.yaml
index.html
.nojekyll
packages/<artifact-id>/<version>.tgz
```

Upload the **contents of `public`**, including `.nojekyll`, to the GitHub Pages
publishing directory or a Pages deployment artifact. This command only produces
files; it does not enable Pages, push a branch, or publish externally. The output
works beneath project paths because links are relative. The landing page lists
versions and downloads; it is not a Storybook preview/authoring server.

## Generate a repository from several packages

Create a configuration outside the output directory:

```yaml
apiVersion: protopipe.dev/v1
packages:
  - archive: ./artifacts/cockpit-1.0.0.tgz
  - archive: ./artifacts/cockpit-2.0.0.tgz
  - archive: ./artifacts/another-component-1.0.0.tgz
```

Relative paths resolve against this YAML file, not the process directory. Absolute archive paths are also supported. Then:

```sh
npm run generate --workspace=@protopipe/artifact-repository -- /absolute/path/repository.yaml /absolute/path/public
```

The actual identity/version comes from each package manifest, independent of its
input filename. Archives use the shared frontend-tooling artifact contract.
Sources may come from separate applications; the generator imports no Cockpit
code. Only the root example orchestration script knows about the example app.

`index.yaml` uses `apiVersion: protopipe.dev/v1`, `kind: ArtifactRepository` and
`entries`, grouped by artifact ID. Each version has `kind`, `level`, `main`,
relative `url`, hexadecimal SHA-256 `digest` of the complete compressed archive,
and compressed `size`. Versions are concrete identifiers, lexically ordered;
there is no semantic-version solver, automatic latest selection or dependency
installer yet. The manifest inventory checksums cover individual package files.

## Retention and failures

Regeneration validates and retains previously indexed versions even if omitted
from the new YAML list. Keep the previous generated output for incremental
publication; starting with an empty directory cannot recover old versions from
GitHub automatically. Identical republishing is allowed; changed archive bytes
under an existing ID/version fail. Removal/garbage collection is not implemented.
A failed validation or conflict leaves the previous output untouched.

The generator rejects unsafe members, links, duplicate or unlisted files and
mismatched checksums without extracting or executing archive contents. Current
limits: 64 MiB compressed per archive, 128 MiB decompressed tar, 32 MiB per file,
10,000 regular members. All configured/retained packages are held in memory;
large repositories require a later streaming implementation. Digests detect
content changes; they do not establish publisher identity or trust.

Generation uses a sibling staging directory and an exclusive `<output>.lock`
directory, then swaps a completed tree into place. Use one generator per output.
The swap may briefly make the directory unavailable to a concurrent static server;
serve the generated tree after building. A killed process can leave a lock,
staging directory or backup requiring operator inspection and cleanup. This is
an offline build tool, not a transactional hosting service. An existing unrelated
nonempty directory is never replaced.

Root Cucumber and Node tests cover multi-package/version output, project-path
HTTP downloads and hashes, retention, idempotency, conflict/tampering failures,
unsafe retained paths and serialized generation.

## Direct static resources (CDN)

Generation also writes a separate root folder:

```text
packages/<id>/<version>.tgz
cdn/<asset-type>/<versioned-component-id>.<extension>
cdn/images/<versioned-component-id>/<asset-path>
cdn/fonts/<versioned-component-id>/<asset-path>
cdn/media/<versioned-component-id>/<asset-path>
```

Each index entry has a `resources` list with `source`, `kind`, relative encoded
`url`, `sha256` and `size`. New component packages project declared CSS, compiled
JavaScript, images, fonts and media under the asset-type paths above. Legacy
packages retain their published `cdn/<level>/<id>/<version>/<original-path>` URLs.
TS, contracts, fixtures and source templates remain in archives. The generator
does not rewrite resource references. Component builds must provide references
that resolve under the GitHub Pages project prefix.
The resource list describes availability, not script/style loading order. In
particular, the Cockpit stylesheet is already embedded in the Page RFA.

Old archive-only indexes are upgraded from their verified packages. Already
published resource metadata and bytes must match the archives; corruption fails
without changing output. Retained versions retain both archive and CDN URLs.

## Automated GitHub Pages publication

The `Publish artifact repository` workflow builds snapshots on pushes to source
branches, including `main`. Each published snapshot uses its commit's short Git
SHA. The index records its publishing branches in `branches`. Several branches
can share one snapshot. Existing versions with no branch metadata stay available
until explicitly removed.

Branch deletion triggers reconciliation with current remote branches. Publish
runs and a daily schedule also reconcile the index. All snapshots stay available
while at least one publishing branch exists. The final branch deletion removes
the archive, its index entry and its CDN files from the deployed tree.

To remove specific old versions, open **Actions → Publish artifact repository →
Run workflow**. Enter one or more exact `artifact-id/version` pairs from
`index.yaml`, separated by spaces or commas. For example, use
`o_trend_v2/v2,p_cockpit_v2/v2`. The default run lists the planned removals in
the build log. Enable **Apply removals and deploy the new Pages tree** to publish
the cleanup. Unknown pairs cause the run to fail before any publication.
Check that live Pages, experiments and retained Labs no longer reference the
versions being removed. Explicit removal can also remove a snapshot of a live
branch. A subsequent build of that snapshot can publish it again.

The workflow serializes publication, restores the previous tree from
`gh-pages` and uploads the rebuilt tree through GitHub Pages Actions.
Repository Pages must use **GitHub Actions** as its build source. Keep the
`gh-pages` branch as storage for retained artifacts. Cleanup removes files
from the live tree. Git history keeps previous trees.
If the `github-pages` environment restricts deployment branches, allow the
source branches that should publish snapshots.

To build locally, run:

```sh
docker compose --profile artifacts run --rm build-artifacts
```
