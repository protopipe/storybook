@tooling @rfa
Feature: Build an independent frontend template
  As a frontend developer
  I want to compile my component through shared tooling
  So that my application can produce an RFA without depending on the Cockpit

  Scenario: Build a deterministic pure RFA from another application's template
    Given an independent frontend template:
      """
      <h1>{{title}}</h1>
      """
    When I compile the template as an RFA
    And I render it with the title "Independent frontend"
    Then the rendered HTML is "<h1>Independent frontend</h1>"
    And rendering the same input produces the same HTML
