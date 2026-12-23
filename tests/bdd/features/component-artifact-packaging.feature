@tooling @artifacts
Feature: Package the complete Cockpit component
  As a frontend developer
  I want a complete versioned artifact of the current Cockpit
  So that it can be distributed independently through a static repository

  Rule: A package identifies all existing component parts
    Example: Package the whole Cockpit Page
      When I package the current Cockpit
      Then its manifest identifies the executable main template
      And it includes CSS, JavaScript, TypeScript, images, templates, contracts and scenario data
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
