# ADR 0015: Compile RFAs to a framework-neutral rendering ABI

## Status

Accepted. The first implementation covers the Cockpit subset.

Amends ADR 0009 by superseding its decision to embed the Handlebars runtime in
newly compiled RFAs. Its pure-rendering, data-contract and verification decisions
remain valid. Existing published artifacts remain unchanged.

## Context

[Composer ADR 0003](https://github.com/protopipe/protopipe-ui-composition-platform/blob/main/doc/adr/0003-introduce-render-function-artifacts-as-the-rendering-boundary.md)
introduces a technology-agnostic rendering boundary and independent frontend
technology choices. It does not explicitly require compilers to eliminate their
source frameworks from executable RFAs.

The Cockpit MVP uses Handlebars precompilation, which still requires the
Handlebars runtime. The build embeds that runtime in the RFA and repeats the
whole renderer in a browser-registration bundle. Merely moving the engine into
a shared runtime would retain a framework-specific execution dependency.

The intended abstraction is instead a shared compiler target: teams can author
components in supported technologies, while Composer and Storybook execute a
common rendering ABI without knowing those technologies.

## Decision

1. Technology-specific build adapters compile the supported rendering semantics
   into ordinary JavaScript render functions targeting the common RFA ABI.
   Handlebars is a build-time dependency, not an execution dependency of the
   resulting RFA. Other technology adapters must satisfy the same boundary.
2. Preserve the current concrete Composer callable:
   `render(context, partials) -> html`. This clarifies the compilation target;
   it does not introduce a new argument list or a framework-runtime injection API.
3. Compile interpolation, escaping, conditions and iteration into deterministic
   rendering code. Generated functions and ordinary helper code are permitted;
   embedded engines, framework-specific template interpreters and required
   preloaded source-framework runtimes are not part of the target RFA format.
4. Compile inclusions across independently addressable component boundaries to
   `partials.include(childId, context, optionalInstanceIndex)`. The host retains
   ownership of namespace construction, indexed selection and experiment
   replacement. Do not flatten these boundaries into a private page registry.
5. Keep templates, styles, images, data contracts and scenario inputs owned by
   their component. Generic host/ABI adapters are technical framework components
   outside Atomic Design; they do not contain an alternative full page renderer
   or require a common Handlebars/React/Angular baseline.
6. Each compiler adapter declares its supported source-language features.
   Unsupported constructs cause an explicit build error rather than silently
   adding a framework runtime or changing semantics. React/Angular support is
   future adapter work, not a promise to compile arbitrary applications without
   their frameworks. Interactive behavior remains governed by the separate IFA
   contract; this decision does not define its compilation or hydration model.

## Consequences and verification requirements

The first implementation slice compiles the Cockpit's supported Handlebars syntax
to the common ABI and removes its dependency on Handlebars during execution.
The general Browser/Composer host boundary remains separate from source technology.
A shared Handlebars runtime and a Composer loader for it are not prerequisites
for this approach.

Compiler conformance must demonstrate unchanged rendering and correct escaping,
explicit rejection of unsupported syntax, execution without source-framework
libraries or globals, and child substitution/indexed namespace equivalence in
Storybook's adapter and a dedicated Composer check. Matching HTML alone does not
prove preserved replacement semantics.

The Cockpit build emits three registration records in one package. Includes
inside multiple nested loops within one RFA fail at build time because one
instance index cannot represent both loop positions. Nested rendering across
separate RFAs preserves each namespace segment. See the
[compiler subset](../../services/frontend-tooling/README.md).

## References

- [ADR 0008: static stories and production composition](0008-separate-static-story-execution-from-production-composition.md)
- [ADR 0009: original whole-page RFA slice](0009-build-cockpit-as-a-pure-page-rfa-with-a-rendering-data-contract.md)
- [arc42: rendering ABI and current implementation](../arc42/08-cross-cutting-concepts.md)
- [Noesis M-003: composability over convenience](https://github.com/protopipe/noesis/blob/main/doc/07_mechanics/approved/M-003_composability_over_convenience.md)
