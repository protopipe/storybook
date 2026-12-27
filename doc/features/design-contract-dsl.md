# Design contract acceptance draft

These examples capture agreed behavior from the [Grill Session](../grill/design-contract-dsl.md).
They are proposed Cucumber wording for review. They do not run in the acceptance suite.
Start with the first rule. The remaining examples document decisions for later work.
The round tags trace each rule to the conversation. Gherkin describes behavior
of the language, while component authors write the compact design DSL.

```gherkin
Feature: Verify design guarantees in a composed page
  As a component author
  I want my design guarantees checked in every composition
  So that a layout regression is caught when the component is integrated

  @round1 @round13
  Rule: Every rendered instance retains its own contract through all parents

    Example: A page breaks one nested card
      Given a page contains a grid with cards A and B
      And the card contract requires its title font to be at least 16 px
      And the grid and page declare no contracts
      When the page renders A with a 16 px title and B with a 15 px title
      Then the integration build fails for the title of card B
      And card A satisfies its title requirement

    Example: A weaker parent rule cannot relax the card contract
      Given a card requires at least 16 px for its title
      And its parent requires at least 14 px for that title
      When the title renders at 15 px
      Then the parent requirement passes
      And the build fails on the card requirement

  @round1 @round2 @round13
  Rule: A nested component starts a new lookup scope

    Example: The grid is missing its own title
      Given the grid requires exactly one "title"
      And its only card has a "title" inside an ordinary wrapper
      When the grid renders without a title of its own
      Then the grid title check fails with zero matches
      And the card finds its own title

    Example: Explicit nesting checks every card separately
      Given the grid requires exactly one "title" in each "StrategyCard"
      When card A renders two titles and card B renders none
      Then the check fails for A with two matches and B with zero matches

    Example: A plural wrapper has its own identity
      Given a card contains a "clusters" wrapper holding two "cluster" elements
      When the card checks each "cluster"
      Then exactly the two inner elements are checked

  @round2 @round3 @round10
  Rule: Cardinality and comparisons have independent outcomes

    Example: An empty action bar
      Given the bar requires at least one action
      And each action must be at least 44 px wide
      And all actions must have equal widths
      When no actions render
      Then only the minimum count fails

    Example: One optional subtitle is allowed
      Given a card declares an optional subtitle
      When cards A, B and C render zero, one and two subtitles respectively
      Then only card C violates the subtitle count

    Example: Each action meets the minimum but the group differs
      Given each action must be at least 44 px wide
      And all actions must have equal widths
      When the widths are 44, 48 and 44 px
      Then only the equal width comparison fails

    Example: Two actions create only one gap
      Given the bar requires equally spaced actions
      When two actions render with a single 8 px gap
      Then the equal spacing comparison passes

  @round7 @round9
  Rule: Rulesets apply explicitly and resolve internal names where declared

    Example: A UX component supplies a ruleset without rendering
      Given MobileFirst declares Touchbutton with a minimum height of 44 px
      And an action bar applies Touchbutton of MobileFirst to each action
      When a 40 px high bar contains one 40 px high action
      Then only the action violates Touchbutton

    Example: A local ruleset cannot replace a nested reference
      Given MobileFirst defines Spacing with a minimum padding of 12 px
      And its Touchbutton follows Spacing
      And MyButton follows Touchbutton of MobileFirst and its own 8 px Spacing
      When MyButton renders with 10 px padding
      Then only the MobileFirst spacing requirement fails

  @round6 @round8
  Rule: A comparison exception changes only its matching requirement

    Example: A short exception survives a value change
      Given the template minimum width changed from 44 to 48 px
      And its maximum width remains 320 px
      When a variant replaces the minimum with 30 px without naming the old value
      Then the variant permits widths from 30 through 320 px
      And the template still requires at least 48 px

    Example: A guarded exception detects a changed value
      Given the template minimum width changed from 44 to 48 px
      When the variant requires "width at least 30px instead of 44px"
      Then the build fails during contract resolution

    Example: A removed minimum leaves a stale exception
      Given the template specifies only a maximum width of 320 px
      When the variant tries to replace the minimum width
      Then the build fails because no minimum matches

    Example: Two distinct minimums are ambiguous
      Given the template applies two rulesets to the same button under identical conditions
      And they require minimum widths of 44 and 36 px respectively
      When an unqualified exception replaces the minimum with 30 px
      Then the build fails because two distinct requirements match

    Example: Two identical minimums count once
      Given the template applies two rulesets to the same button under identical conditions
      And both require a minimum width of 44 px
      When an unqualified exception replaces the minimum with 30 px
      Then the variant permits a width of 30 px

    Example: A second rule prevents the requested relaxation
      Given the template applies Touch Target and Accessibility to the same button under identical conditions
      And Touch Target requires 44 px and Accessibility requires 36 px minimum width
      When a variant lowers only the Touch Target minimum to 30 px
      Then resolution fails before rendering because 30 px is still forbidden

  @round8 @round9
  Rule: Omissions apply only to the comparison and preserve independent guarantees

    Example: Omit one predicate
      Given the template requires at least 44 px in both dimensions
      When the variant omits the minimum width
      Then a 30 px wide and 44 px high target satisfies the variant
      And a 30 px wide and 40 px high target fails the height check

    Example: Omit one contributing ruleset
      Given the template applies Touch Target and Accessibility to the same button under identical conditions
      And Touch Target requires at least 44 px in both dimensions
      And Accessibility independently requires at least 44 px in width
      When the variant omits Touch Target
      Then the minimum width remains 44 px and the minimum height is removed

    Example: The same ruleset is reached twice
      Given the template applies Touchbutton and Brand to the same button under identical conditions
      And both follow Spacing of MobileFirst
      And only that ruleset requires padding
      When the comparison omits Spacing of MobileFirst
      Then neither inclusion path contributes a padding requirement

  @round11
  Rule: Context tags apply across catalogs within the Page selection

    Example: A desktop application selects two contexts
      Given the component catalog declares desktop, compact and mobile
      And the Page selects Desktop Fullscreen tagged desktop
      And it selects Desktop Splitview tagged desktop and compact from another catalog
      When the composition checks its inherited design
      Then desktop rules run in both contexts
      And compact rules run only in Desktop Splitview
      And mobile rules are reported as untested without failing the build

    Example: A misspelled tag
      Given the only declared tag is mobile
      When a component references "moblie"
      Then the component build fails on the unknown tag

  @round12
  Rule: Each child scenario selects its own checks in a shared usage context

    Example: The Page tailors two cards independently
      Given a Page scenario selects Selected for card A and Default for card B
      And it supplies a different title for each card
      When the Page renders in Desktop Fullscreen and Desktop Splitview
      Then both cards retain their respective titles across both contexts
      And both cards run their common checks in each context
      And only card A runs the Selected checks in each context
```

## Handoff

The proposed first executable feature path is `tests/bdd/features/design-contract-dsl.feature`.
Keep the first two examples together for the handoff to Inherited Component
Invariants. Review wording before promotion. Geometry, clickability and replay
need separate decisions in rounds 10 and 14 before adding their examples.
