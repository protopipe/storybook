# GitHub Pages artifact repository

Status: Discovery draft; proposed examples, no executable bindings or implementation claim.

As a frontend developer, I want to publish and discover versioned static component
artifacts so that a fresh application build can consume them without a registry service.

Scope: static discoverable metadata and component packages hosted under a GitHub
Pages project path. No Helm schema requirement, authoring API or Composer CDN
publisher is implied. Packaging is supplied by the build feature. This draft is
not authorization to publish to a live repository.

```gherkin
Feature: Distribute component artifacts through GitHub Pages
  Rule: Published metadata identifies concrete retrievable artifacts
    Example: Consume a published strategy-card version
      Given strategy-card version "1.0.0" is published under a GitHub Pages project path
      When a fresh build selects that version from the repository metadata
      Then it retrieves the package and its declared dependencies
      And it builds without relying on the publisher's local files

  Rule: Versioned review inputs remain stable
    Example: Publish the next card version
      Given a retained Lab references published strategy-card version "1.0.0"
      When version "2.0.0" is published
      Then the original version still resolves to the same artifact content
      And the Lab does not silently select version "2.0.0"

  Rule: Repository failures are visible to the consuming build
    Example: A required published dependency is unavailable
      Given repository metadata references a required artifact that cannot be retrieved
      When a Page build resolves that dependency
      Then the build fails identifying the unavailable artifact
```

Discovery/Design questions: archive/index format, integrity verification,
publication ordering and recovery from partial publication, rejection of changed
content at an existing version, retention and cache policy. These are proposals,
not implemented storage guarantees. Artifact aggregation remains host-independent.

Completion proposal: publish a fixture repository/export and consume it from a
clean build with a project-path prefix; verify retrieval and missing-file failure.
Live publication is a separate operational action.
