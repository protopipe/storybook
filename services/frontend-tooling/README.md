# Frontend tooling

The private TypeScript workspace package `@protopipe/frontend-tooling` implements
[ADR 0015](../../doc/adr/0015-compile-rfas-to-a-framework-neutral-rendering-abi.md).
Use trusted local templates and JSON input. Handlebars parses templates during
the build. The emitted JavaScript runs in the host without a template engine.

- `compileRfa({sourceRoot, pageTemplate, dataBinding})` emits a single function
  expression. The caller supplies any referenced children through the ABI.
- `compileRfaTree({...options, id})` resolves reachable quoted includes under
  `sourceRoot/<child-id>/index.hbs` and returns a map of IDs to expressions,
  children first. Missing, cyclic and unsafe paths fail the build.
- `createHost(registry, replacements)` from `@protopipe/frontend-runtime` renders trusted
  functions using Composer's string-output semantics. Each include gets the
  selected data under the original binding (default `data`) and a scoped
  namespace. `context.rfaIndex` carries the inherited display index. Only a local
  loop supplies a new instance index to the host.

The supported subset covers literal text, comments, escaped own-property paths,
current context, `@index`, `if`, `each`, inverse branches and static quoted
partials with an optional data path. Use JSON arrays for ordered collections.
Helper calls, unescaped interpolation, parent paths, dynamic partials and
unsupported blocks fail compilation. Includes within multiple nested loops in a single template also fail because the ABI supplies one instance index per include. The compiler targets deterministic RFAs.
Interactive handlers and other source frameworks require separate adapters.

Run `npm test` at the workspace root. Set `COMPOSER_REPO_PATH` to the Composer
checkout to require the isolated JavaScript reference test. It also runs
automatically when the Composer repository is checked out beside Storybook.
