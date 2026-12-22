@storybook @stories @api
Feature: Share a sequence of frontend states
  As a frontend or UX practitioner
  I want to save a story made from published states
  So that colleagues can review the same sequence

  Scenario: A saved story survives a service restart
    Given the example frontend application has been published
    When I save the story "Market review" with these steps:
      | state           |
      | default         |
      | market-pressure |
    And the Storybook service restarts
    Then another reader can find the story "Market review"
    And its steps remain in this order:
      | state           |
      | default         |
      | market-pressure |
