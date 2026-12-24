@storybook @labs
Feature: Review immutable Lab configurations
  As a frontend or UX practitioner
  I want a shared Lab link to preserve its review configuration
  So that later changes do not change an existing review

  @api
  Scenario: A new revision does not change an older Lab link
    Given a saved Lab "Market Lab" selects "market-pressure"
    When I publish a new revision selecting "growth-acceleration"
    And I resolve the original Lab link
    Then the resolved Lab still selects "market-pressure"
    And the saved Lab has two distinct revisions

  @api
  Scenario: Retained review inputs survive cleanup of the current build
    Given a saved Lab "Retained review" selects "market-pressure"
    And the current application build is no longer available
    When I resolve the original Lab link
    Then the resolved Lab still selects "market-pressure"
    And the pinned preview remains available

  @api
  Scenario: Cleanup of a Lab makes its old link explicitly unavailable
    Given a saved Lab "Old review" selects "market-pressure"
    And the saved Lab has been cleaned up
    When I resolve the original Lab link
    Then the Lab is reported as unavailable

  Rule: A Lab revision exposes its pinned Composer experiment
    @api
    Example: Export an immutable Composer experiment configuration
      Given a saved Lab "Component test" selects "market-pressure" and replaces "o_trend_v1" with "o_trend_s0123456789ab" in namespace "p_cockpit_v3.1.o_strategy-card_v3.*"
      When I request its Composer configuration
      Then the configuration targets the Lab revision and Page scope
      And the challenger replaces the exact component IDs in the exact namespace
      And the control variant leaves components unchanged
      When I publish a new revision without a component replacement
      And I request the original revision configuration
      Then the original challenger still replaces the exact component IDs in the exact namespace
      And the new revision has no component replacement

  Rule: Component replacements use distinct versioned RFA IDs
    @api
    Example: Reject a malformed component replacement
      When I create a Lab replacement from "o_trend_v1" to "o_trend_v1"
      Then Lab publication is rejected with a replacement validation error

  Rule: A shared Lab applies to its visitor
    @browser
    Example: A shared link activates a Lab for its visitor and can be left
      Given a saved Lab "Review session" selects "market-pressure"
      When a visitor opens the original Lab link
      Then a banner identifies the active Lab "Review session"
      And the visitor sees the "Market Response Strategy" preview
      When the visitor leaves the Lab
      Then the active Lab banner disappears
      And the visitor sees the "Enterprise Expansion" preview
