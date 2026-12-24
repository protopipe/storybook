@tooling @artifacts
Feature: Package Cockpit components independently
  As a frontend developer
  I want each Cockpit RFA published as a separate versioned artifact
  So that components can be distributed and replaced independently

  Rule: A component package identifies its executable and owned resources
    Example: Package the Cockpit Page
      When I package the current Cockpit
      Then its manifest identifies the executable main template
      And it includes its CSS, images and Page contract
      And each packaged file matches its manifest checksum

  Rule: Identical component inputs produce identical archives
    Example: Package the Cockpit twice
      When I package the current Cockpit twice
      Then both complete artifact archives have identical bytes and versions

  Rule: Missing declared resources are build errors
    Example: A required image is absent
      Given a component package declares an image that is missing
      When I attempt to package that component
      Then packaging fails identifying the missing image

  Rule: Each component in the Page tree is published as an independently addressable RFA
    Example: Package a Page and its reachable component RFAs
      When I package the current Cockpit
      Then its manifest contains separate artifacts for the Page, Trend and Strategy Card
      And each artifact has an atomic-level-prefixed versioned ID
      And the Page references its children by their versioned IDs

  Rule: Components in one pipeline share its release or source revision
    Example: Build a release from a pinned revision
      When I package Cockpit release 7 from Git commit "0123456789abcdef0123456789abcdef01234567"
      Then all component IDs use release version 7
      And every component records the full source commit
