# Framework-neutral RFA compilation

- Story — As a frontend developer I want a common rendering target so that the
  same compiled components run in Storybook and Composer without Handlebars.
- Branch — `feature/framework-neutral-rfas` from `main` at
  `9a5ff2a4b33239234190a99bf97893da02f98704`.
- Feature — [compiler examples](../../tests/bdd/features/framework-neutral-rfas.feature).
- Decision — [ADR 0015](../adr/0015-compile-rfas-to-a-framework-neutral-rendering-abi.md).
  The user chose a framework-neutral compiler target and authorized implementation.

## Three Amigos

Product, development and testing reviewed the first slice. Keep the Cockpit
package and existing Composer callable. Compile the supported Handlebars subset
at build time. Export independent Page, strategy-card and trend registrations.
The host selects replacements and builds namespaces. A generic browser host
serves the whole tree. The package still publishes one catalog entry.

Unsupported syntax fails at build time. Other source adapters, interactive
components and new Composer infrastructure are out of scope. No new network
endpoint or load scenario is introduced.

## Evidence

The initial Cucumber example detected the old embedded runtime. The automated
examples now exercise isolated rendering, indexed substitution and rejection of
unsupported helpers. Node conformance checks compare all three states byte for
byte with Handlebars and run the Composer JavaScript sources in isolation.
This covers the rendering boundary without starting the Rust/Deno service.
Playwright checks browser replacement alongside existing visual contracts.
See arc42 sections 8.8 and 10.10.

The three uncompressed browser registrations total 28,351 bytes compared to
136,442 bytes for the former browser renderer. Both measurements exclude the
host adapter and static assets.

Review found an ambiguous namespace for includes inside two local loops. A
regression test first reproduced the missing diagnostic. The compiler now
rejects such includes with their location. Nested loops for HTML and nested
RFAs with their own indexed includes remain supported. Follow-up review
confirmed the fix.

Type checking and repository generation passed. All 24 Node tests and 22
Cucumber scenarios (133 steps) passed. Playwright passed 25 of 26 checks on
the first run. The desktop Lab deep-link test exceeded 30 seconds and passed
in 29.6 seconds on an isolated retry with a 90-second timeout. The checked-in
timeouts are unchanged. All four generated JavaScript files in the archive
matched the local CDN copies byte for byte.
