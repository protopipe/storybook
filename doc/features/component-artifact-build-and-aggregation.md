# Component artifact build and Page aggregation

Status: Discovery draft; proposed examples, no executable bindings or implementation claim.

As a frontend developer, I want versioned component packages and Page resource
aggregation so that independently built components form a deployable composition.

Scope: CSS, compiled JS from maintained TS, images, main/additional templates,
manifest, backend contract documents and scenario stub data. Metadata describes
these files; it is not itself a backend contract. Prepared component artifacts
remain individually renderable. Pages receive final compilation/optimization.
Logical composition namespaces do not require install-time reference rewriting.

```gherkin
Feature: Build component artifacts and aggregate Page resources
  Rule: A component package exposes its main entry and declared supporting files
    Example: Build a strategy-card artifact
      Given strategy-card has a main template, CSS, TypeScript, an image, a backend contract and scenario data
      When its versioned component artifact is built
      Then its manifest identifies the main entry and every declared supporting file
      And the contract and scenario data are retained in the artifact

  Rule: Selected component versions have stable resource references
    Example: Two versions use the same image filename
      Given a Page selects strategy-card versions "1.0.0" and "2.0.0" in different slots
      And both versions contain "icon.svg"
      When the Page is built
      Then both image versions have distinct versioned resource paths
      And each rendered slot references its selected version
      And no installation namespace rewrite is required

  Rule: Page assembly preserves component behavior and replacement boundaries
    Example: Optimize a Page with an independently replaceable card
      Given the Cockpit includes strategy-card through the shared include ABI
      When the Page and its resources receive final optimization
      Then its declared rendering and visual checks still pass
      And the strategy-card slot remains replaceable through Composer semantics

  Rule: Invalid required dependencies fail the Page build
    Example: A selected child artifact is missing
      Given the Cockpit requires strategy-card version "1.0.0"
      And that artifact cannot be resolved
      When the Page is built
      Then the build fails with the unresolved dependency identified
      And no substitute version is silently selected
```

Design questions: manifest/entrypoint schema, package identity and dependency
compatibility rules, asset base URL, optimizer and deterministic resource order.
Verify early-minified inputs experimentally rather than assume concatenation is safe.
Define the mandatory automatic default-composition checks before implementation.

Completion proposal: build the modular Cockpit with all declared file categories,
verify the default composition, and demonstrate the missing-dependency failure.
