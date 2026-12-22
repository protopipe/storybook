# Frontend Tooling

Private workspace package `@protopipe/frontend-tooling`. The first extracted
capability is `compileRfa({ sourceRoot, pageTemplate, dataBinding })`: it compiles
trusted local Handlebars source into a self-contained pure RFA expression.
Neither file discovery nor output names are tied to Cockpit. A root framework
test builds a separate minimal application to exercise that boundary.

The example application remains responsible for its input schema, fixture
resolution, artifact manifest and application-specific export choices.

This first increment does not implement a published package/CLI, full build
optimization, IFA compilation, independent child-RFA substitution or a generic
scenario schema. Those capabilities can be extracted incrementally, using the
example as the consumer rather than making it part of the tooling.

Install and test through the repository root npm workspace. Generic tests live
in `tests/framework`; component tests belong to the example application.


The compiler implementation and public options are TypeScript. Tests exercise
it through both typed Node checks and a Cucumber acceptance feature. Generated
RFA source is JavaScript because that is the host ABI's executable format.
