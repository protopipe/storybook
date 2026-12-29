# Design contract acceptance draft

These examples capture agreed behavior from the [Grill Session](../grill/design-contract-dsl.md).
They are proposed Cucumber wording for review. They do not run in the acceptance suite.
Start with the first rule. The remaining examples document decisions for later work.
The round tags trace each rule to the conversation. Examples tagged `@boundary_proposal` await agreement. Gherkin describes behavior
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
      And the grid and page declare no design contracts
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

  @round15_1
  Rule: Clickability requires an enabled control that can receive pointer input

    Example: A transparent overlay intercepts input across the entire viewport
      Given Checkout requires its buyButton to be visible, enabled and clickable
      And the visible, enabled button is fully in the viewport
      And a transparent overlay outside Checkout intercepts all pointer input
      When the composition checks Checkout without clicking
      Then visible and enabled pass
      And clickable fails the build
      And the failure identifies the button without naming the overlay

    Example: An unobstructed button is disabled
      Given a visible, disabled buyButton is fully in the viewport and unobstructed
      When the composition evaluates its activation state and clickability
      Then disabled passes
      And enabled and clickable both fail

  @round15_2
  Rule: Clickability is checked without corrective scrolling

    Example: A sticky header blocks the button at the landing position
      Given ProductPage requires buyButton to be clickable at "purchaseSection"
      And jumping there leaves the enabled button entirely behind a sticky header that intercepts input
      And scrolling slightly would expose the button
      When the composition checks the landing position
      Then clickable fails the build
      And the scroll position remains unchanged from landing

    Example: A button could be reached by scrolling
      Given ProductPage requires buyButton to be clickable without an at reference
      And the enabled button is entirely below the current viewport
      And scrolling down would reveal it
      When the composition checks the current view
      Then clickable fails the build
      And the scroll position remains unchanged

  @round15_3
  Rule: Clickability requires the entire intended interaction area

    Example: The center remains reachable while the top edge is blocked
      Given Checkout requires its enabled buyButton to be clickable
      And the entire button is inside the viewport
      And a sticky header intercepts pointer input only over the top quarter of the button
      When the composition checks clickability at the current position
      Then clickable fails the build even though the center receives pointer input

  @round15_4
  Rule: Visible and fully visible require the same complete view of an object

    Example: The carousel previews the next product
      Given the carousel is entirely in the viewport
      And its container shows only the left quarter of the next product
      When the composition evaluates visibility for that product
      Then partially visible passes
      And visible and fully visible both fail

    Example: The complete product is below the viewport
      Given the carousel lies entirely below the current viewport
      And the selected product is fully rendered, unclipped and unobstructed
      When the composition evaluates visibility for that product
      Then visible and fully visible both pass
      And partially visible fails

  @round15_5
  Rule: Viewport checks use the current view and fold checks use the initial view

    Example: A jump brings the purchase button into view
      Given buyButton starts entirely below the initial viewport
      And outside viewport and below the fold both pass for buyButton
      When a jump to purchaseSection brings the whole button into the viewport
      Then in viewport and fully in viewport both pass
      And partially in viewport and outside viewport both fail
      And below the fold still passes

    Example: A product image spans the initial fold
      Given the upper half of a product image is inside the initial viewport
      And its lower half is below the initial viewport
      When the composition checks the initial view
      Then partially in viewport and across the fold both pass
      And in viewport and outside viewport both fail
      And above the fold and below the fold both fail

    Example: A heading scrolls out of view
      Given a heading starts entirely inside the initial viewport
      When scrolling down moves the heading entirely above the current viewport
      Then outside viewport and above the fold both pass

  @round15_6
  Rule: Scroll checks cover only the positions requested by the contract

    Example: A sticky button is blocked only halfway down the page
      Given ProductPage requires buyButton to be clickable only at top and at bottom
      And the button is clickable at both positions
      And an overlay blocks it halfway down the page
      When the composition checks the contract
      Then both clickability checks pass
      And no intermediate scroll position is checked

  @round16_1
  Rule: Each visual row follows its reading direction

    Scenario Outline: Select the first and last cards in each row
      Given the document order is A, B, C, D, E, F
      And the rows from top to bottom are [C, A], [B, D], [E, F] when listed from left to right
      And the grid uses <direction> reading order
      When the design groups all cards by row
      Then first "card" selects <first> across the three rows
      And last "card" selects <last> across the three rows

      Examples:
        | direction     | first   | last    |
        | left-to-right | C, B, E | A, D, F |
        | right-to-left | A, D, F | C, B, E |

  @round16_2
  Rule: Visual rows use vertical overlap within the selected scope

    Example: A shifted card exposes an alignment defect
      Given cards A, B and C are each 100 pixels tall in one grid
      And the cards occupy disjoint horizontal spans
      And A and B start at the same height while C starts 20 pixels lower
      When the grid groups the three cards by row
      Then A, B and C belong to the same row
      And aligned top fails for that row

    Example: Two adjacent grids each check their own first card
      Given two StrategyGrid instances have a common top edge and left-to-right reading order
      And the left grid shows one row [A, B] and the right grid shows one row [C, D]
      When each instance checks the first card of each visual row
      Then the left grid checks A
      And the right grid checks C

  @round16_3
  Rule: Each selected card must belong to exactly one visual row

    Example: A tall card spans two rows equally
      Given cards A and B form the top row and D and E form the bottom row
      And card C spans the full height of both equally tall rows beside them
      When StrategyGrid groups all five cards by row to check same height
      Then the build fails because card C cannot be assigned to a unique row
      And the same height check does not run for that grouping

  @round16_4
  Rule: Any positive overlap along the grouping axis counts

    Scenario Outline: Heights share one pixel or just meet
      Given a grid contains only two cards that are each 100 pixels tall
      And their horizontal spans are disjoint
      And the second card starts <offset> pixels below the top of the first
      When the grid groups both cards by row
      Then the number of rows is <rows>

      Examples:
        | offset | rows |
        | 99     | 1    |
        | 100    | 2    |

  @round16_5
  Rule: Geometric equality allows a tolerance while minimum requirements remain strict

    Scenario Outline: Compare two card widths
      Given one card is 100px wide and another is <width> wide
      When the design checks "<assertion>" across both cards
      Then the assertion <result>

      Examples:
        | width    | assertion             | result |
        | 100.5px  | same width            | passes |
        | 100.51px | same width            | fails  |
        | 102px    | same width within 2px | passes |
        | 102.1px  | same width within 2px | fails  |

    Example: A button falls just below the minimum
      Given buyButton is 43.99px wide
      When the design checks "width at least 44px"
      Then the assertion fails

  @round16_6
  Rule: First and last selections carry no existence requirement

    Example: The empty grid has no first or last row
      Given the grid lookup succeeds with zero cards
      When the design checks card heights in the first and last rows
      Then both selections are empty and the checks pass
      And no card height is measured

    Example: The empty grid explicitly requires a card
      Given the grid lookup succeeds with zero cards
      And the design requires at least one "card"
      When the design also checks card widths in the first and last columns
      Then only the minimum count requirement fails

  @round17_1
  Rule: A ruleset can expose a single guarantee with several assertions

    Example: Reuse the minimum touch target size independently
      Given MobileFirst defines MinimumTouchTarget with minimum width and height of 44px
      And its Touchbutton ruleset follows MinimumTouchTarget and requires clickability
      And MyTouchButton follows only MinimumTouchTarget of MobileFirst
      When MyTouchButton is 48px wide, 40px high and disabled
      Then the minimum width passes and the minimum height fails
      And no clickability check is applied to MyTouchButton

  @round17_2
  Rule: Available designs and their rulesets can be referenced without export declarations

    Example: Two consumers reuse an available design in different ways
      Given the build has access to StrategyCard with no explicit exports
      And StrategyCard declares and follows Typography and Spacing
      When ExperimentCard follows Typography of StrategyCard
      And PreviewCard is similar to StrategyCard without exceptions
      Then ExperimentCard receives only Typography from StrategyCard
      And PreviewCard receives both Typography and Spacing from StrategyCard

  @round17_3
  Rule: A named scroll target must resolve exactly once in scope

    Scenario Outline: The requested purchase section is missing or ambiguous
      Given ProductPage requires buyButton to be clickable at "purchaseSection"
      And the current ProductPage instance contains <count> matching sections
      When the runner prepares the requested view
      Then the build fails because the scroll target "purchaseSection" is <reason>
      And the clickability check in that block does not run

      Examples:
        | count | reason    |
        | 0     | missing   |
        | 2     | ambiguous |

  @round18_1
  Rule: An adapter must support every applicable assertion in full

    Example: An inherited check exceeds the selected adapter's capabilities
      Given a Page inherits a Checkout requirement that buyButton is clickable
      And the requirement applies in the selected scenario and context
      And the adapter can check pointer input only at the center of a button
      When the build resolves the required capabilities
      Then the build fails because the adapter lacks full support for clickable
      And no pass or failure is attributed to buyButton

  @round18_2
  Rule: Adapter conformance requires the complete Protopipe adapter feature suite

    Example: A project uses only a subset of the language
      Given a project uses only width and height checks
      And its adapter passes every scenario except one skipped clickability scenario
      When Protopipe evaluates adapter conformance for the targeted version
      Then the adapter fails conformance even though the project never checks clickability

    Example: A weaker interpretation fails the shared feature
      Given the shared clickability scenario has a button with a blocked edge and a reachable center
      When an adapter reports that button as clickable
      Then the adapter fails the shared scenario and cannot claim conformance

  @round18_3
  Rule: Independent adapters can translate the same contract in different languages

    Example: Two adapters enforce the same tolerance without a central interpreter
      Given two adapters implemented in different languages each read the same DSL source
      And the contract requires "same width" for two cards
      And both observe widths of 100px and 100.51px
      When each adapter translates and evaluates the contract in its own framework
      Then both report a failed width assertion under the default tolerance

  @round18_4
  Rule: Plugins and adapters share the same syntax for a language version

    Example: An object reference is missing its closing quote
      Given an editor plugin and a build adapter target the same DSL version
      And the contract contains the following incomplete object reference
        """
        Design of "Checkout"
          its "buyButton
            visible
        """
      When both tools check the contract syntax
      Then both report an unterminated object name on line 2
      And the adapter rejects the contract before rendering

  @round18_5
  Rule: Indentation determines the scope of nested checks

    Example: A dedent returns to the design scope
      Given the following contract
        """
        Design of "Checkout"
            on mobile
                its "buyButton"
                    clickable
            its "title"
                visible
        """
      When the adapter reads the contract
      Then the clickability check applies only on mobile
      And the title visibility check applies in every selected context

    Example: A dedent falls between two enclosing levels
      Given the following contract
        """
        Design of "Checkout"
          its "buyButton"
            visible
           clickable
        """
      When the adapter reads the contract
      Then it reports invalid indentation on line 4 before rendering

  @round18_6
  Rule: Keyword case is flexible and identifier case is significant

    Example: Capitalize the first word of each line
      Given a contract checks visible on its "buyButton"
      When the author changes only "its" to "Its" and "visible" to "Visible"
      Then the same visibility check applies to the same object

    Example: A similarly named object cannot satisfy a required reference
      Given Checkout contains only a visible object named "BuyButton"
      When the contract requires its "buyButton" to be visible
      Then the required object lookup fails because "buyButton" is missing

  @round18_7
  Rule: Publishers validate their own contracts and consumers check selected contexts

    Example: A mobile ruleset disappears from a component dependency
      Given ActionBar references Touchbutton of MobileFirst in a declared mobile context
      And MobileFirst no longer provides Touchbutton
      When the publisher builds ActionBar
      Then the build fails on the unresolved ruleset before rendering

    Example: Backoffice removes an unused context from its catalog
      Given BackofficePage selects only desktop contexts
      And a published ActionBar has valid mobile and desktop checks
      When BackofficePage builds after removing the unused mobile context from its catalog
      Then the inherited desktop checks run
      And the mobile checks remain untested without failing the build

    Example: A new child release drops mobile support
      Given BackofficePage selects only desktop contexts
      When it adopts a valid ActionBar release that removes its mobile context and mobile checks
      Then the inherited desktop checks still run
      And the removal does not fail the integration build

  @round18_8
  Rule: Browser diagnostics distinguish repeated instances with CSS selectors

    Example: Only the second card fails its inherited check
      Given one ProductGrid renders three ProductCard instances in DOM order A, B, C
      And only card B fails its inherited buyButton clickability check
      When the browser adapter records the failure
      Then the recorded CSS selector matches exactly card B in the rendered composition
      And recording the failure leaves the scroll position unchanged

  @round18_9
  Rule: Design-only components use the regular component lifecycle

    Example: A team publishes reusable rules without a UI
      Given MobileFirst contains only a valid design declaring Touchbutton
      When the team builds and publishes MobileFirst as a regular versioned component
      Then the build validates the design without rendering MobileFirst
      And MyTouchButton can depend on that version and follow Touchbutton of MobileFirst

    Example: A broken reference prevents publication
      Given MobileFirst contains only a design whose Touchbutton ruleset follows an undefined Spacing ruleset
      When the team builds MobileFirst for publication
      Then static validation fails on Spacing without rendering
      And the invalid version cannot be published

  @round18_10
  Rule: A qualified exception block targets one ruleset in a comparison

    Background:
      Given StrategyCard follows Touchbutton of MobileFirst
      And Touchbutton requires minimum width and height of 44px
      And the variant declares
        """
        Design of "ExperimentCard"
          is similar to "StrategyCard"
            except in "Touchbutton" of "MobileFirst"
              width at least 30px instead of 44px
              height at least 30px
        """

    Example: Both changes target the same source
      Given no other requirement constrains those dimensions
      When the comparison resolves
      Then ExperimentCard permits a width and height of 30px
      And StrategyCard retains both 44px minimums

    Example: Another source still blocks the requested minimum
      Given StrategyCard also follows Accessibility requiring 44px minimum width on the same object under identical conditions
      When the comparison resolves
      Then the build fails before rendering because Accessibility still excludes a width of 30px

  @round18_11
  Rule: A component can define stable invariants without a design contract

    Example: A component declares a data invariant in its input schema
      Given a component explicitly requires a nonempty title in its input schema
      And it has no design contract and no children
      When the build checks for applicable design contracts
      Then the absence of a design contract causes no build failure
      And the input schema still requires a nonempty title

  @round18_12
  Rule: An experiment preserves the guarantees of each selected artifact and its composition

    Example: A variant changes only its own minimum width
      Given StrategyCard requires a minimum width of 44px
      And an experiment explicitly substitutes CompactCard with a minimum width of 30px
      And the page independently requires every card to be at least 36px wide
      When the selected CompactCard renders at 32px
      Then CompactCard satisfies its own width requirement
      And the page requirement fails the integration build
      And StrategyCard retains its original 44px minimum in the control

    Example: An unchanged descendant keeps its data and design guarantees
      Given both card variants include the same ActionBar through a wrapper
      And ActionBar requires a nonempty label in its input schema and a visible button in its design
      When the experimental variant supplies a nonempty label but hides the button
      Then the label passes input validation
      And the inherited button visibility check fails the integration build

  @grammar_review
  Rule: A design can combine compatible comparison templates

    Example: Both templates contribute independent bounds
      Given the variant declares
        """
        Design of "ExperimentCard"
          is similar to "TouchCard"
          is similar to "CompactCard"
        """
      And TouchCard requires root width at least 44px
      And CompactCard requires root width at most 60px
      When the comparison resolves
      Then the variant permits root widths from 44px through 60px
      And reversing the two comparisons produces the same requirements

    Example: Two templates contradict each other on the same object
      Given one template requires buyButton width at least 44px on mobile
      And another template requires buyButton width at most 36px on mobile
      When a variant compares with both templates
      Then resolution fails before rendering

    Example: Different scenarios can have different bounds
      Given one template requires root width at least 44px when Ready
      And another template requires root width at most 36px when Loading
      When a variant compares with both templates
      Then both bounds are retained under their respective scenarios

    Example: Different tags can overlap in one usage context
      Given a Compact Phone context is tagged mobile and compact
      And one template requires root width at least 44px on mobile
      And another template requires root width at most 36px on compact
      When a variant compares with both templates
      Then the bounds conflict for Compact Phone

  @grammar_review
  Rule: When selects the named scenario of the scoped instance

    Example: A child matches independently of its Page scenario
      Given the Page scenario is Default
      And its two cards use Selected and Default respectively
      And the Page contract contains
        """
        Design of "GridPage"
          each "Card"
            when "Selected"
              width at least 44px
        """
      When both cards render at 40px wide
      Then only the Selected card fails the width check

  @boundary_proposal
  Rule: A nested exception affects only the matching application of its source

    Background:
      Given StrategyCard applies Touchbutton of MobileFirst to buyButton on mobile and desktop
      And StrategyCard also applies it to cancelButton on mobile
      And each application requires width at least 44px

    Example: A mobile exception leaves the two other applications intact
      Given the variant declares
        """
        Design of "ExperimentCard"
          is similar to "StrategyCard"
            except in "Touchbutton" of "MobileFirst"
              on mobile
                its "buyButton"
                  width at least 30px instead of 44px
        """
      When the comparison resolves
      Then buyButton requires 30px on mobile and 44px on desktop
      And cancelButton still requires 44px on mobile

    Example: Removing the targeted application leaves a stale exception
      Given the variant targets Touchbutton of MobileFirst on buyButton on mobile
      And the template removes only that application
      When the comparison resolves
      Then the missing mobile buyButton requirement fails resolution

    Example: Another template still blocks the requested deviation
      Given the variant lowers the mobile buyButton minimum from 44px to 30px in StrategyCard
      And a second template independently requires 36px for buyButton on mobile
      When both comparisons resolve
      Then resolution fails because the second template still excludes 30px

  @grammar_review
  Rule: Reference cycles are reported before rendering

    Scenario Outline: A reference leads back to an active definition
      Given A references B through <reference>
      And B references A through <reference>
      When the publisher resolves A
      Then resolution fails with the chain A, B, A

      Examples:
        | reference     |
        | follows       |
        | is similar to |

    Example: Two branches reach a shared definition
      Given a design follows Touch and Compact
      And both rulesets follow the same Spacing ruleset
      When the publisher resolves the design
      Then Spacing resolves through both branches without a cycle error

  @grammar_review
  Rule: Ambiguous overlapping groups fail before collective assertions

    Scenario Outline: One item bridges two otherwise separate groups
      Given items A, B and C span 0 to 10px, 9 to 19px and 18 to 28px along the <axis>
      And the items are separated along the perpendicular axis
      When the contract groups them by <group>
      Then grouping fails because B overlaps both groups and has no unique assignment
      And the collective assertion is unevaluated

      Examples:
        | axis       | group  |
        | vertical   | row    |
        | horizontal | column |

    Example: All three objects share a positive span
      Given the vertical spans of A, B and C are 0 to 10px, 5 to 15px and 9 to 19px
      And their horizontal spans are disjoint
      When the contract groups them by row
      Then one row contains A, B and C

  @grammar_review
  Rule: Row grouping rejects objects whose layout bounds overlap in area

    Example: Two cards explicitly share one CSS grid cell
      Given this rendered markup and stylesheet
        """html
        <style>
          .CardGrid { display: grid; direction: ltr; }
          .CardGrid > .card {
            grid-area: 1 / 1;
            justify-self: start;
            align-self: start;
            height: 40px;
          }
          #a { width: 80px; }
          #b { width: 120px; }
        </style>
        <div class="CardGrid">
          <div class="card" id="a">A</div>
          <div class="card" id="b">B</div>
        </div>
        """
      And the design checks
        """
        Design of "CardGrid"
          all "card" grouped by row
            first "card"
              width at least 100px
        """
      When the contract groups the cards by row
      Then grouping fails because the layout bounds of cards A and B overlap in area
      And the first card selection and width check remain unevaluated

    Example: Adjacent cards share an edge
      Given two cards share a vertical span
      And their horizontal spans are 0 to 80px and 80 to 160px
      When the contract groups them by row
      Then grouping succeeds and both cards belong to the same row

  @grammar_review
  Rule: Equal spacing compares consecutive edge gaps within each group

    Scenario Outline: Different object sizes with equal edge gaps
      Given a visual <group> contains objects spanning 0 to 20px, 30 to 60px and 70 to 110px along its reading axis
      When the contract checks equally spaced within the <group>
      Then the spacing check passes because both gaps are 10px

      Examples:
        | group  |
        | row    |
        | column |

    Example: Row wrapping starts a new gap sequence
      Given two rows each have two cards
      And their respective horizontal gaps are 8px and 16px
      When the contract groups the cards by row and checks equally spaced
      Then each row passes its own spacing check

    Scenario Outline: Spacing uses the same gaps in either reading direction
      Given three cards in one row have consecutive horizontal gaps of 8px and <gap>
      And the row uses <direction> reading order
      When the contract checks equally spaced
      Then the spacing check <result>

      Examples:
        | gap    | direction     | result |
        | 8.50px | left-to-right | passes |
        | 8.50px | right-to-left | passes |
        | 8.51px | left-to-right | fails  |
        | 8.51px | right-to-left | fails  |

    Example: Adjacent edges can have equally zero gaps
      Given three cards in a row have consecutive horizontal gaps of 0px and 0px
      When the contract checks equally spaced
      Then the spacing check passes

  @grammar_review
  Rule: Equality tolerances apply to the full spread of measurements

    Scenario Outline: Adjacent differences are inside the tolerance
      Given three card widths are 100px, 100.25px and <third>
      When the contract checks same width with the default tolerance
      Then the result is <result>

      Examples:
        | third    | result  |
        | 100.50px | passing |
        | 100.51px | failing |

    Scenario Outline: An exact width uses the measured value
      Given buyButton measures <width> wide
      When the contract checks "width 44px"
      Then the width check <result>

      Examples:
        | width   | result |
        | 44.00px | passes |
        | 44.01px | fails  |
        | 43.99px | fails  |
  @grammar_review
  Rule: Any assertion can be omitted from a template comparison

    Example: Omit clickability while keeping visibility
      Given StrategyCard requires buyButton to be visible and clickable
      And ExperimentCard declares
        """
        Design of "ExperimentCard"
          is similar to "StrategyCard"
            except
              its "buyButton"
                without clickable
        """
      When the comparison resolves
      Then the comparison requires buyButton to be visible
      And it contributes no clickability assertion for buyButton
      And StrategyCard still requires both assertions

    Example: Omit a collective assertion and an explicit minimum count
      Given StrategyGrid requires at least three cards
      And it checks same width and not overlapping across all cards
      And ExperimentGrid declares
        """
        Design of "ExperimentGrid"
          is similar to "StrategyGrid"
            except
              without minimum count of "card"
              all "card"
                without same width
        """
      When ExperimentGrid renders two nonoverlapping cards of different widths
      Then the comparison passes its overlap check
      And it contributes neither a minimum count nor a same width check

```

## Handoff

The proposed first executable feature path is `tests/bdd/features/design-contract-dsl.feature`.
Keep the first two examples together for the handoff to Inherited Component
Invariants. Review wording before promotion. Replay still needs a separate decision before adding its examples.
