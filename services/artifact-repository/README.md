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
