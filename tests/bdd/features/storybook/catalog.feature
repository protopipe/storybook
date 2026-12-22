@storybook @catalog @api
Feature: Discover published frontend components
  As a frontend or UX practitioner
  I want to discover applications and their published component states
  So that I can review the interface without importing its source code

  Scenario: Discover the example application and its Cockpit page
    Given the example frontend application has been published
    When I browse the application catalog
    Then the application "Example Frontend Application" is listed
    And the page "Executive Cockpit" offers these states:
      | state               |
      | default             |
      | market-pressure     |
      | growth-acceleration |
    And the page exposes its data and visual contracts
