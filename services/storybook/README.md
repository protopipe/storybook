# Storybook catalog and authoring service

The TypeScript/Node service is distinct from the example frontend. It imports no Cockpit sources and executes no RFA code on the
server. It discovers build manifests and serves their pre-rendered states.

## Current capabilities

- Discover configured application build directories via `catalog.manifest.json`.
- Display the application, its Page RFA, named states, contracts and internal
  template references. Internal templates are not separate deployable RFAs.
- Create stories as ordered selections of pre-rendered states.
- Create Labs as a selected state and ordinary Composer-compatible data-override
  experiment configuration. Initial Labs contain one experiment for one Page;
  arbitrary component replacement and multiple-experiment editing are future work.
- Save immutable revisions with pinned copies of build outputs. Links activate
  a specific revision directly, with a visible Lab banner and leave action.
- Share records across users. Active selection is per browser session; creating
  or activating a Lab does not mutate the example's current default.
- Serve existing snapshots independently of newer source builds. Missing or
  modified snapshot dependencies produce an explicit HTTP 410/unavailable view.

Playback uses already-rendered immutable HTML. The Lab model records an effective
data override; no Composer process is required or contacted. This increment
validates one whole-page case, not a general replacement/experiment interpreter.

## Run

Use `npm ci`, `npm run build` and `npm start` from the repository root.
Defaults are `127.0.0.1:3000`, source `../examplefrontendapplication/dist`, and
persistent authoring data in this service's `.data` directory (gitignored).

- `STORYBOOK_SOURCES`: path-delimited list of trusted build directories.
- `STORYBOOK_DATA_DIR`: shared persistent storage directory.
- `HOST`, `PORT`: service binding.

The `storybook` Compose profile builds and runs this service and keeps data in
a named volume. A native restart uses the same directory. The service is an
initial authoring implementation without authentication or production access
control; the default native binding is local. The UI remains plain static
HTML/CSS/JS, while shared authoring/persistence requires this server. Exporting
saved authoring state for a standalone GitHub Pages catalog is not implemented.

## Interfaces

| Endpoint | Meaning |
| --- | --- |
| `GET /api/catalog` | Discovered application/component metadata |
| `GET /api/stories`, `GET /api/labs` | Shared available revisions |
| `POST /api/stories`, `POST /api/labs` | Create immutable revision 1 |
| `POST /api/{stories,labs}/{id}/revisions` | Create a new revision |
| `GET /api/{stories,labs}/{id}/revisions/{revision}` | Resolve and check pinned dependencies |
| `/artifacts/{applicationId}/...` | Current built example outputs |
| `/snapshots/{stories,labs}/{id}/{revision}/...` | Immutable copied outputs |
| `/design-checks/{digest}/` | Retained failing design check and its recorded browser view |

Story creation supplies `title`, `applicationId`, `componentId`, and ordered
`stateIds`. Lab creation supplies the same identity fields and `stateId`.
The UI currently uses manifest state order for story steps; arbitrary reordering
is not implemented. Deeplinks use `?story={id}&revision={n}` or
`?lab={id}&revision={n}`. No editing operation rewrites an existing revision.

A manifest is a local frontend discovery protocol, not ProtoCatalog's global
feature/contract graph. ProtoCatalog integration and ownership schemas remain
separate design questions.

### Replaying design contract failures

The Cockpit build prints a Replay URL for failed assertions. Storybook opens
the retained HTML at the checked viewport and scroll landing and outlines
the contract's component instance. Each recording pins the scenario, context
tags, HTML and assets. Storybook verifies those files before replay and
records these views separately from author-created Stories and Labs.

For CI, set `STORYBOOK_BASE_URL` on the build to the deployed Storybook URL and
provide `STORYBOOK_DESIGN_REPLAY_DIR` to the build and server. Alternatively,
publish the contents of the build's replay directory into the replay
directory that the server reads. The default directory is the
`design-checks` subdirectory of Storybook's data directory. The default URL
is `http://localhost:3000`. A reverse proxy can expose the replay routes
under a path prefix by forwarding the request after removing the prefix.

## Testing

Framework/Storybook tests live in root `tests/framework` and `tests/storybook`.
The example retains its rendering and visual-contract tests. Root Playwright
config starts a real service with isolated temporary persistence; it verifies
catalog discovery, state preview, shared stories, pinned Lab revisions, user
isolation and leaving/unavailable behavior on desktop and mobile. Root
`npm run test:all` is the common suite. CI uses the same Compose test entrypoint.

Cleanup policy, authentication, storage adapters, large-artifact performance,
external discovery and IFA event playback remain open. Current snapshots copy
whole application builds and verify file hashes on reads; this deliberately
simple implementation favors correctness over storage efficiency.


Maintained sources are TypeScript. `npm run build` compiles the browser entrypoint
with `tsc`; Node startup uses `tsx`. Shared models describe catalog and revision
boundaries. Cucumber.js acceptance features live in root `tests/bdd`; use
`npm run test:bdd` after installing browser dependencies, or the common Compose
profile. The old Rust example and runner are no longer part of the workspace.
