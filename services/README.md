# Services

- `examplefrontendapplication`: reference frontend application containing the
  pure Cockpit Page RFA, fixtures, contracts and component tests. Previously
  named `cockpit`; the application is a consumer, not the Storybook framework.
- `frontend-tooling`: reusable RFA compiler extracted from the example build.
  It is currently a private workspace package, not a published CLI.
- `storybook`: frontend catalog and authoring service. It discovers build
  manifests and persists immutable Story/Lab revisions with their dependencies.

All three maintained services use TypeScript. The former Rust scaffold was removed.
