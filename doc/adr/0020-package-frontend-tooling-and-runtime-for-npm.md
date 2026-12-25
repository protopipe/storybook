# ADR 0020 – Package frontend tooling and runtime for npm

## Status

Accepted

## Decision

Build separate npm packages for the RFA compiler and artifact packaging helpers
and for the runtime. Release tarballs expose the existing entry points as ESM
and include generated TypeScript declarations. The workspace packages continue
to resolve their TypeScript sources for development. The browser adapter uses
the same runtime source in the workspace and in the release tarball.

Stage library versions under the `@protopipeio` npm scope from Storybook. An
authorized npm maintainer approves each staged package with 2FA. Consumers
such as the Scaffold and ProtoCockpit own their application contracts, fixtures
and build scripts. Storybook discovers their build output through the catalog
manifest.
