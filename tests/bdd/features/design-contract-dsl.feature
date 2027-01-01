Feature: Verify design guarantees in a composed page

  Rule: Every rendered instance retains its own contract through all parents

    Example: A page breaks one nested card
      Given a page contains two cards inside a grid without a design contract
      And the card design requires its title font size to be at least 16px
      When the page builds with card A at 16px and card B at 15px
      Then the build fails only the title requirement of card B

    Example: A weaker parent requirement leaves the child's guarantee in force
      Given the rendered composition is
        """
        <main class="Page">
          <article class="Card" id="a">
            <h2 class="title" style="font-size:15px">Title</h2>
          </article>
        </main>
        """
      And the Page design is
        """
        Design of "Page"
          each "Card"
            its "title"
              font size at least 14px
        """
      And the Card design is
        """
        Design of "Card"
          its "title"
            font size at least 16px
        """
      When the composition build checks the Default scenario
      Then the build fails with 1 failed check
      And the Page check on title passes
      And the Card check on title fails

  Rule: Each required object is looked up within its own component instance

    Example: A nested title does not satisfy the grid's title requirement
      Given the rendered composition is
        """
        <section class="Grid">
          <article class="Card" id="a">
            <h2 class="title" style="font-size:16px">Title</h2>
          </article>
        </section>
        """
      And the Grid design is
        """
        Design of "Grid"
          its "title"
            font size at least 16px
        """
      And the Card design is
        """
        Design of "Card"
          its "title"
            font size at least 16px
        """
      When the composition build checks the Default scenario
      Then the build fails with 1 failed check
      And the Grid check on title fails
      And the Card check on title passes

    Example: Duplicate objects fail only the required selection
      Given the rendered composition is
        """
        <article class="Card">
          <h2 class="title">Title</h2>
          <h2 class="title">Duplicate</h2>
        </article>
        """
      And the Card design is
        """
        Design of "Card"
          its "title"
            font size at least 16px
        """
      When the composition build checks the Default scenario
      Then the build fails with 1 failed check
      And the Card check on title fails

    Example: A contractless grid is still a scope boundary
      Given the rendered composition is
        """
        <main class="Page">
          <section class="Grid">
            <h2 class="title" style="font-size:16px">Grid title</h2>
          </section>
        </main>
        """
      And Grid is a component without a design contract
      And the Page design is
        """
        Design of "Page"
          its "title"
            font size at least 16px
        """
      When the composition build checks the Default scenario
      Then the build fails with 1 failed check
      And the Page check on title fails

  Rule: Optional and universal selectors permit empty matches

    Example: An absent optional subtitle leaves other assertions active
      Given the rendered composition is
        """
        <article class="Card" style="width:120px"></article>
        """
      And the Card design is
        """
        Design of "Card"
          optional "subtitle"
            font size at least 16px
          each "action"
            width at least 44px
          width at least 100px
        """
      When the composition build checks the Default scenario
      Then the build passes
      And the Card check on Card passes

  Rule: A contract applies only its selected scenario and context conditions

    Example: The same mobile check applies only in its named scenario
      Given the rendered composition is
        """
        <article class="Card" id="a" style="width:40px"></article>
        """
      And the Card design is
        """
        Design of "Card"
          when "Selected"
            on mobile
              width at least 44px
        """
      When the composition build checks the Selected scenario tagged desktop
      Then the build passes
      When the composition build checks the Default scenario tagged mobile
      Then the build passes
      When the composition build checks the Selected scenario tagged mobile
      Then the build fails with 1 failed check
      And the Card check on Card fails

    Example: A child scenario overrides the Page default for that instance
      Given the rendered composition is
        """
        <article class="Card" data-scenario="Selected" id="a" style="width:40px"></article>
        <article class="Card" data-scenario="Default" id="b" style="width:40px"></article>
        """
      And the Card design is
        """
        Design of "Card"
          when "Selected"
            width at least 44px
        """
      When the composition build checks the Default scenario
      Then the build fails with 1 failed check
      And that failure identifies the element named a

  Rule: Minimum counts and collective measurements are independent

    Example: An empty action bar fails only its minimum count
      Given the rendered composition is
        """
        <section class="ActionBar"></section>
        """
      And the ActionBar design is
        """
        Design of "ActionBar"
          at least one "action"
          each "action"
            width at least 44px
          all "action"
            same width
        """
      When the composition build checks the Default scenario
      Then the build fails with 1 failed check
      And the failing check reports 'requires at least 1 "action" but found 0'

    Example: Three individually valid widths can fail the collective comparison
      Given the rendered composition is
        """
        <section class="ActionBar">
          <div class="action" style="width:44px"></div>
          <div class="action" style="width:44.4px"></div>
          <div class="action" style="width:44.8px"></div>
        </section>
        """
      And the ActionBar design is
        """
        Design of "ActionBar"
          each "action"
            width at least 44px
          all "action"
            same width
        """
      When the composition build checks the Default scenario
      Then the build fails with 1 failed check
      And the failing check reports "requires same width"

  Rule: An applied ruleset resolves its references in the declaring design

    Example: An imported ruleset retains its lexical dependency
      Given the rendered composition is
        """
        <button class="MyButton" style="padding:10px">Buy</button>
        """
      And the MobileFirst design is
        """
        Design of "MobileFirst"
          Ruleset "Spacing"
            padding at least 12px
          Ruleset "Touchbutton"
            follows "Spacing"
        """
      And the MyButton design is
        """
        Design of "MyButton"
          Ruleset "Spacing"
            padding at least 8px
          follows "Spacing"
          follows "Touchbutton" of "MobileFirst"
        """
      When the composition build checks the Default scenario
      Then the build fails with 1 failed check
      And the MyButton checks on MyButton include 1 pass and 1 failure

  Rule: Invalid contract definitions fail before view preparation

    Example: An object name has an unclosed quote
      Given the rendered composition is
        """
        <article class="Card"></article>
        """
      And the Card design is
        """
        Design of "Card"
          its "title
            font size at least 16px
        """
      When the composition build checks the Default scenario
      Then contract resolution fails before view preparation with "Card line 2: Unclosed quote"

    Example: A cycle in unused rulesets still invalidates the design
      Given the rendered composition is
        """
        <article class="Card"></article>
        """
      And the Card design is
        """
        Design of "Card"
          Ruleset "A"
            follows "B"
          Ruleset "B"
            follows "A"
        """
      When the composition build checks the Default scenario
      Then contract resolution fails before view preparation with "Ruleset cycle: Card.A -> Card.B -> Card.A"

    Example: An unknown context tag fails even in an unselected view
      Given the rendered composition is
        """
        <article class="Card"></article>
        """
      And the publisher catalog declares only mobile
      And the Card design is
        """
        Design of "Card"
          on moblie
            width at least 44px
        """
      When the composition build checks the Default scenario
      Then contract resolution fails before view preparation with 'Unknown context tag "moblie" in "Card"'

  Rule: Row grouping separates shared height from overlapping layout area

    Example: Two side-by-side cards can share a row with misaligned top edges
      Given the rendered composition is
        """
        <style>
          .Grid { position: relative; }
          .card { position: absolute; width: 80px; height: 40px; }
          #a { left: 0; top: 0; }
          #b { left: 80px; top: 10px; }
        </style>
        <section class="Grid">
          <div class="card" id="a">A</div>
          <div class="card" id="b">B</div>
        </section>
        """
      And the Grid design is
        """
        Design of "Grid"
          all "card" grouped by row
            aligned top
        """
      When the composition build checks the Default scenario
      Then the build fails with 1 failed check
      And the failing check reports "aligned top"

    Example: An overlap in area prevents all row checks
      Given the rendered composition is
        """
        <style>
          .Grid { display: grid; }
          .card { grid-area: 1 / 1; width: 80px; height: 40px; }
        </style>
        <section class="Grid"><div class="card">A</div><div class="card">B</div></section>
        """
      And the Grid design is
        """
        Design of "Grid"
          all "card" grouped by row
            same width
        """
      When the composition build checks the Default scenario
      Then the build fails with 1 failed check
      And the failing check reports "overlap"

    Example: A side-by-side card can bridge two separate rows
      Given the rendered composition is
        """
        <style>
          .Grid { position: relative; }
          .card { position: absolute; width: 40px; height: 10px; }
          #a { left: 0; top: 0; }
          #b { left: 40px; top: 9px; }
          #c { left: 80px; top: 18px; }
        </style>
        <section class="Grid">
          <div class="card" id="a">A</div>
          <div class="card" id="b">B</div>
          <div class="card" id="c">C</div>
        </section>
        """
      And the Grid design is
        """
        Design of "Grid"
          all "card" grouped by row
            same width
        """
      When the composition build checks the Default scenario
      Then the build fails with 1 failed check
      And the failing check reports "more than one row"

  Rule: Grouping can select the first or last visual members

    Example: The first card is checked separately in each column
      Given the rendered composition is
        """
        <style>
          .Grid { display: grid; grid-template-columns: 120px 120px; gap: 10px; }
          .card { height: 40px; }
        </style>
        <section class="Grid">
          <div class="card" style="grid-area: 2 / 1; width: 35px">Bottom left</div>
          <div class="card" style="grid-area: 2 / 2; width: 35px">Bottom right</div>
          <div class="card" style="grid-area: 1 / 2; width: 55px">Top right</div>
          <div class="card" style="grid-area: 1 / 1; width: 45px">Top left</div>
        </section>
        """
      And the Grid design is
        """
        Design of "Grid"
          all "card" grouped by column
            first "card"
              width at least 44px
        """
      When the composition build checks the Default scenario
      Then the build passes
      And the Grid checks on card include 2 passes and 0 failures

    Example: The first row uses visual order and the last row has its own checks
      Given the rendered composition is
        """
        <style>
          .Grid { display: grid; direction: rtl; grid-template-columns: 100px 100px; }
          .card { height: 40px; justify-self: start; }
        </style>
        <section class="Grid">
          <div class="card" style="grid-area: 2 / 1; width: 35px">Bottom right</div>
          <div class="card" style="grid-area: 1 / 2; width: 50px">Top left</div>
          <div class="card" style="grid-area: 1 / 1; width: 80px">Top right</div>
        </section>
        """
      And the Grid design is
        """
        Design of "Grid"
          all "card" grouped by row
            first row
              first "card"
                width 80px
              last "card"
                width 50px
            last row
              each "card"
                width 35px
        """
      When the composition build checks the Default scenario
      Then the build passes
      And the Grid checks on card include 3 passes and 0 failures

    Example: A row uses the direction of its layout container
      Given the rendered composition is
        """
        <section class="Grid" dir="ltr">
          <div dir="rtl" style="display:flex">
            <div class="card" style="width:80px; height:40px">Right</div>
            <div class="card" style="width:50px; height:40px">Left</div>
          </div>
        </section>
        """
      And the Grid design is
        """
        Design of "Grid"
          all "card" grouped by row
            first "card"
              width 80px
        """
      When the composition build checks the Default scenario
      Then the build passes
      And the Grid checks on card include 1 pass and 0 failures

    Example: The last column follows right-to-left reading order
      Given the rendered composition is
        """
        <style>
          .Grid { display: grid; direction: rtl; grid-template-columns: 100px 100px; }
          .card { height: 40px; }
        </style>
        <section class="Grid">
          <div class="card" style="grid-column: 2; width: 60px">Left</div>
          <div class="card" style="grid-column: 1; width: 80px">Right</div>
        </section>
        """
      And the Grid design is
        """
        Design of "Grid"
          all "card" grouped by column
            last column
              each "card"
                width 60px
        """
      When the composition build checks the Default scenario
      Then the build passes
      And the Grid checks on card include 1 pass and 0 failures

    Example: Empty groups do not make an implicit existence assertion
      Given the rendered composition is
        """
        <section class="Grid"></section>
        """
      And the Grid design is
        """
        Design of "Grid"
          all "card" grouped by row
            first row
              first "card"
                width at least 44px
            last "card"
              height at least 44px
        """
      When the composition build checks the Default scenario
      Then the build passes
      And the Grid checks on card include 0 passes and 0 failures

    Example: A card bridging two columns has no unique column
      Given the rendered composition is
        """
        <style>
          .Grid { position: relative; }
          .card { position: absolute; width: 10px; height: 40px; }
          #a { left: 0; top: 0; }
          #b { left: 9px; top: 40px; }
          #c { left: 18px; top: 80px; }
        </style>
        <section class="Grid">
          <div class="card" id="a">A</div>
          <div class="card" id="b">B</div>
          <div class="card" id="c">C</div>
        </section>
        """
      And the Grid design is
        """
        Design of "Grid"
          all "card" grouped by column
            first "card"
              height at least 44px
        """
      When the composition build checks the Default scenario
      Then the build fails with 1 failed check
      And the failing check reports "more than one column"

  Rule: Collective geometry uses the rendered edges of the selected objects

    Scenario Outline: Column spacing compares vertical gaps between unequal heights
      Given the rendered composition is
        """
        <style>
          .Grid { position: relative; }
          .card { position: absolute; width: 40px; }
          #a { top: 0; height: 20px; }
          #b { top: 30px; height: 30px; }
          #c { top: <third top>px; height: 40px; }
        </style>
        <section class="Grid">
          <div class="card" id="a">A</div>
          <div class="card" id="b">B</div>
          <div class="card" id="c">C</div>
        </section>
        """
      And the Grid design is
        """
        Design of "Grid"
          all "card" grouped by column
            equally spaced
        """
      When the composition build checks the Default scenario
      Then the Grid check on card <outcome>

      Examples:
        | third top | outcome |
        | 70        | passes  |
        | 71        | fails   |

    Example: A collective non-overlap check rejects overlapping layout area
      Given the rendered composition is
        """
        <style>
          .Grid { display: grid; }
          .card { grid-area: 1 / 1; width: 40px; height: 40px; }
        </style>
        <section class="Grid"><div class="card">A</div><div class="card">B</div></section>
        """
      And the Grid design is
        """
        Design of "Grid"
          all "card"
            not overlapping
        """
      When the composition build checks the Default scenario
      Then the build fails with 1 failed check
      And the failing check reports "overlap"

  Rule: A design comparison applies the resolved template to the variant

    Example: A variant checks a minimum inherited from the template ruleset
      Given the rendered composition is
        """
        <article class="Variant" style="width:40px"></article>
        """
      And the Template design is
        """
        Design of "Template"
          Ruleset "Size"
            width at least 44px
          follows "Size"
        """
      And the Variant design is
        """
        Design of "Variant"
          is similar to "Template"
        """
      When the composition build checks the Default scenario
      Then the build fails with 1 failed check
      And the Variant check on Variant fails
      And the failing check reports "requires width at least 44px"

    Scenario Outline: Multiple compatible templates contribute both limits
      Given the rendered composition is
        """
        <article class="Variant" style="width:<width>px"></article>
        """
      And the Minimum design is
        """
        Design of "Minimum"
          width at least 44px
        """
      And the Maximum design is
        """
        Design of "Maximum"
          width at most 60px
        """
      And the Variant design is
        """
        Design of "Variant"
          is similar to "Minimum"
          is similar to "Maximum"
        """
      When the composition build checks the Default scenario
      Then the Variant checks on Variant include <passes> passes and <failures> failures

      Examples:
        | width | passes | failures |
        | 44    | 2      | 0        |
        | 60    | 2      | 0        |
        | 42    | 1      | 1        |
        | 61    | 1      | 1        |

    Example: Incompatible limits fail before a view is prepared
      Given the rendered composition is
        """
        <article class="Variant"></article>
        """
      And the Minimum design is
        """
        Design of "Minimum"
          width at least 44px
        """
      And the Maximum design is
        """
        Design of "Maximum"
          width at most 36px
        """
      And the Variant design is
        """
        Design of "Variant"
          is similar to "Minimum"
          is similar to "Maximum"
        """
      When the composition build checks the Default scenario
      Then contract resolution fails before view preparation and reports "width"

    Example: Exclusive scenarios can have different bounds
      Given the rendered composition is
        """
        <article class="Variant" style="width:30px"></article>
        """
      And the Minimum design is
        """
        Design of "Minimum"
          when "Ready"
            width at least 44px
        """
      And the Maximum design is
        """
        Design of "Maximum"
          when "Loading"
            width at most 36px
        """
      And the Variant design is
        """
        Design of "Variant"
          is similar to "Minimum"
          is similar to "Maximum"
        """
      When the composition build checks the Loading scenario
      Then the build passes
      And the Variant check on Variant passes

    Example: A published context can activate two conflicting tags
      Given the rendered composition is
        """
        <article class="Variant"></article>
        """
      And the publisher catalog includes a context tagged mobile and compact
      And the Minimum design is
        """
        Design of "Minimum"
          on mobile
            width at least 44px
        """
      And the Maximum design is
        """
        Design of "Maximum"
          on compact
            width at most 36px
        """
      And the Variant design is
        """
        Design of "Variant"
          is similar to "Minimum"
          is similar to "Maximum"
        """
      When the composition build checks the Default scenario
      Then contract resolution fails before view preparation and reports "width"

    Example: An ordinary nested object keeps the owning scenario
      Given the rendered composition is
        """
        <article class="Variant"><div class="title" style="width:30px"></div></article>
        """
      And the Minimum design is
        """
        Design of "Minimum"
          when "Ready"
            its "title"
              width at least 44px
        """
      And the Maximum design is
        """
        Design of "Maximum"
          its "title"
            when "Loading"
              width at most 36px
        """
      And the Variant design is
        """
        Design of "Variant"
          is similar to "Minimum"
          is similar to "Maximum"
        """
      When the composition build checks the Loading scenario
      Then the build passes
      And the Variant check on title passes

    Example: A comparison cycle reports its reference chain
      Given the rendered composition is
        """
        <article class="Base"></article>
        """
      And the Base design is
        """
        Design of "Base"
          is similar to "Variant"
        """
      And the Variant design is
        """
        Design of "Variant"
          is similar to "Base"
        """
      When the composition build checks the Default scenario
      Then contract resolution fails before view preparation and reports "Base -> Variant -> Base"

  Rule: A replacement changes only the matching template assertion

    Example: A short exception replaces the minimum and retains the maximum
      Given the rendered composition is
        """
        <article class="Template" style="width:30px"></article>
        <article class="Variant" style="width:30px"></article>
        """
      And the Template design is
        """
        Design of "Template"
          width at least 48px
          width at most 320px
        """
      And the Variant design is
        """
        Design of "Variant"
          is similar to "Template"
            except width at least 30px
        """
      When the composition build checks the Default scenario
      Then the build fails with 1 failed check
      And the Template checks on Template include 1 pass and 1 failure
      And the Variant checks on Variant include 2 passes and 0 failures

    Example: A guard detects a changed template value
      Given the rendered composition is
        """
        <article class="Variant" style="width:50px"></article>
        """
      And the Template design is
        """
        Design of "Template"
          width at least 48px
        """
      And the Variant design is
        """
        Design of "Variant"
          is similar to "Template"
            except width at least 30px instead of 44px
        """
      When the composition build checks the Default scenario
      Then contract resolution fails before view preparation and reports "44"

    Example: The duplicate predicate from two sources is replaced once
      Given the rendered composition is
        """
        <article class="Variant" style="width:30px"></article>
        """
      And the Template design is
        """
        Design of "Template"
          Ruleset "Touch"
            width at least 44px
          Ruleset "Accessibility"
            width at least 44px
          follows "Touch"
          follows "Accessibility"
        """
      And the Variant design is
        """
        Design of "Variant"
          is similar to "Template"
            except width at least 30px
        """
      When the composition build checks the Default scenario
      Then the build passes
      And the Variant checks on Variant include 1 pass and 0 failures

    Example: Different minima make an unqualified replacement ambiguous
      Given the rendered composition is
        """
        <article class="Variant"></article>
        """
      And the Template design is
        """
        Design of "Template"
          width at least 44px
          width at least 36px
        """
      And the Variant design is
        """
        Design of "Variant"
          is similar to "Template"
            except width at least 30px
        """
      When the composition build checks the Default scenario
      Then contract resolution fails before view preparation and reports "ambiguous"

    Example: An independently applied source still blocks a qualified relaxation
      Given the rendered composition is
        """
        <article class="Variant" style="width:60px"></article>
        """
      And the Standards design is
        """
        Design of "Standards"
          Ruleset "Touch"
            width at least 44px
          Ruleset "Accessibility"
            width at least 36px
        """
      And the Template design is
        """
        Design of "Template"
          follows "Touch" of "Standards"
          follows "Accessibility" of "Standards"
        """
      And the Variant design is
        """
        Design of "Variant"
          is similar to "Template"
            except in "Touch" of "Standards" width at least 30px
        """
      When the composition build checks the Default scenario
      Then contract resolution fails before view preparation and reports "36"

    Example: Unreachable conditions do not block a replacement
      Given the rendered composition is
        """
        <article class="Variant" style="width:30px"></article>
        """
      And the publisher catalog has separate contexts tagged mobile and desktop
      And the Template design is
        """
        Design of "Template"
          width at least 44px
        """
      And the DesktopOrMobile design is
        """
        Design of "DesktopOrMobile"
          on desktop
            on mobile
              width at least 36px
        """
      And the Variant design is
        """
        Design of "Variant"
          is similar to "Template"
            except width at least 30px
          is similar to "DesktopOrMobile"
        """
      When the composition build checks the Default scenario tagged mobile
      Then the build passes
      And the Variant check on Variant passes

    Scenario Outline: Exception order does not change the result when both sources relax
      Given the rendered composition is
        """
        <article class="Variant" style="width:30px"></article>
        """
      And the Standards design is
        """
        Design of "Standards"
          Ruleset "Touch"
            width at least 44px
          Ruleset "Accessibility"
            width at least 36px
        """
      And the Template design is
        """
        Design of "Template"
          follows "Touch" of "Standards"
          follows "Accessibility" of "Standards"
        """
      And the Variant design is
        """
        Design of "Variant"
          is similar to "Template"
            except in "<first>" of "Standards" width at least 30px
            except in "<second>" of "Standards" width at least 30px
        """
      When the composition build checks the Default scenario
      Then the build passes
      And the Variant check on Variant passes

      Examples:
        | first         | second        |
        | Accessibility | Touch         |
        | Touch         | Accessibility |

  Rule: Omissions remove only contributions from the comparison

    Example: An independent ruleset retains a minimum after a whole-ruleset omission
      Given the rendered composition is
        """
        <article class="Variant" style="width:40px;height:30px"></article>
        """
      And the Standards design is
        """
        Design of "Standards"
          Ruleset "Touch"
            width at least 44px
            height at least 44px
          Ruleset "Accessibility"
            width at least 44px
        """
      And the Template design is
        """
        Design of "Template"
          follows "Touch" of "Standards"
          follows "Accessibility" of "Standards"
        """
      And the Variant design is
        """
        Design of "Variant"
          is similar to "Template"
            except without "Touch" of "Standards"
        """
      When the composition build checks the Default scenario
      Then the build fails with 1 failed check
      And the failing check reports "requires width at least 44px"

    Example: Omit a predicate without disabling a child contract
      Given the rendered composition is
        """
        <article class="Variant" style="width:30px;height:44px">
          <div class="Child" style="width:30px"></div>
        </article>
        """
      And the Child design is
        """
        Design of "Child"
          width at least 44px
        """
      And the Template design is
        """
        Design of "Template"
          width at least 44px
          height at least 44px
        """
      And the Variant design is
        """
        Design of "Variant"
          is similar to "Template"
            except without minimum width
        """
      When the composition build checks the Default scenario
      Then the build fails with 1 failed check
      And the Child check on Child fails
      And the Variant check on Variant passes

    Example: Omit an independent collective assertion from the template root
      Given the rendered composition is
        """
        <article class="Variant">
          <div class="action" style="width:44px"></div>
          <div class="action" style="width:60px"></div>
        </article>
        """
      And the Template design is
        """
        Design of "Template"
          at least two "action"
          all "action"
            same width
            not overlapping
        """
      And the Variant design is
        """
        Design of "Variant"
          is similar to "Template"
            except without same width
        """
      When the composition build checks the Default scenario
      Then the build passes
      And the Variant checks on action include 2 passes and 0 failures

    Example: A ruleset directly applied by the variant remains active
      Given the rendered composition is
        """
        <article class="Variant" style="width:40px"></article>
        """
      And the Standards design is
        """
        Design of "Standards"
          Ruleset "Touch"
            width at least 44px
        """
      And the Template design is
        """
        Design of "Template"
          follows "Touch" of "Standards"
        """
      And the Variant design is
        """
        Design of "Variant"
          is similar to "Template"
            except without "Touch" of "Standards"
          follows "Touch" of "Standards"
        """
      When the composition build checks the Default scenario
      Then the build fails with 1 failed check
      And the failing check reports "requires width at least 44px"

    Example: Omitting one origin removes both paths to the same definition
      Given the rendered composition is
        """
        <article class="Variant" style="padding:0;width:100px"></article>
        """
      And the Standards design is
        """
        Design of "Standards"
          Ruleset "Spacing"
            padding at least 12px
          Ruleset "Touch"
            follows "Spacing"
          Ruleset "Brand"
            follows "Spacing"
        """
      And the Template design is
        """
        Design of "Template"
          follows "Touch" of "Standards"
          follows "Brand" of "Standards"
          width at least 80px
        """
      And the Variant design is
        """
        Design of "Variant"
          is similar to "Template"
            except without "Spacing" of "Standards"
        """
      When the composition build checks the Default scenario
      Then the build passes
      And the Variant checks on Variant include 1 pass and 0 failures

  Rule: A nested exception edits only the selected template path and conditions

    Example: Relax only the mobile purchase button of the variant
      Given the rendered composition is
        """
        <article class="ExperimentCard">
          <div class="buyButton" style="width:30px"></div>
          <div class="cancelButton" style="width:44px"></div>
        </article>
        """
      And the MobileFirst design is
        """
        Design of "MobileFirst"
          Ruleset "Touchbutton"
            width at least 44px
        """
      And the StrategyCard design is
        """
        Design of "StrategyCard"
          on mobile
            its "buyButton"
              follows "Touchbutton" of "MobileFirst"
            its "cancelButton"
              follows "Touchbutton" of "MobileFirst"
          on desktop
            its "buyButton"
              follows "Touchbutton" of "MobileFirst"
        """
      And the ExperimentCard design is
        """
        Design of "ExperimentCard"
          is similar to "StrategyCard"
            on mobile
              its "buyButton"
                except in "Touchbutton" of "MobileFirst" width at least 30px instead of 44px
        """
      When the composition build checks the Default scenario tagged mobile
      Then the build passes
      And the ExperimentCard check on buyButton passes
      And the ExperimentCard check on cancelButton passes
      When the composition build checks the Default scenario tagged desktop
      Then the build fails with 1 failed check
      And the ExperimentCard check on buyButton fails
      And the failing check reports "requires width at least 44px"

    Example: An unqualified nested exception replaces a repeated identical assertion
      Given the rendered composition is
        """
        <article class="Variant"><div class="buyButton" style="width:30px"></div></article>
        """
      And the Template design is
        """
        Design of "Template"
          Ruleset "Touch"
            width at least 44px
          Ruleset "Accessibility"
            width at least 44px
          its "buyButton"
            follows "Touch"
            follows "Accessibility"
        """
      And the Variant design is
        """
        Design of "Variant"
          is similar to "Template"
            its "buyButton"
              except width at least 30px
        """
      When the composition build checks the Default scenario
      Then the build passes
      And the Variant check on buyButton passes

    Example: A stale path fails before rendering
      Given the rendered composition is
        """
        <article class="Variant"></article>
        """
      And the Template design is
        """
        Design of "Template"
          its "cancelButton"
            width at least 44px
        """
      And the Variant design is
        """
        Design of "Variant"
          is similar to "Template"
            its "buyButton"
              except width at least 30px
        """
      When the composition build checks the Default scenario
      Then contract resolution fails before view preparation and reports "found 0"

    Example: A different ruleset on the same object still blocks relaxation
      Given the rendered composition is
        """
        <article class="Variant"><div class="buyButton" style="width:60px"></div></article>
        """
      And the Template design is
        """
        Design of "Template"
          Ruleset "Touch"
            width at least 44px
          Ruleset "Accessibility"
            width at least 36px
          its "buyButton"
            follows "Touch"
            follows "Accessibility"
        """
      And the Variant design is
        """
        Design of "Variant"
          is similar to "Template"
            its "buyButton"
              except in "Touch" of "Template" width at least 30px
        """
      When the composition build checks the Default scenario
      Then contract resolution fails before view preparation and reports "36px"

    Example: Removing a nested measurement retains the required object
      Given the rendered composition is
        """
        <article class="Variant"></article>
        """
      And the Template design is
        """
        Design of "Template"
          its "buyButton"
            width at least 44px
        """
      And the Variant design is
        """
        Design of "Variant"
          is similar to "Template"
            its "buyButton"
              except without minimum width
        """
      When the composition build checks the Default scenario
      Then the build fails with 1 failed check
      And the failing check reports 'expected exactly one "buyButton" but found 0'

    Example: A replacement targets only the last member of the first visual row
      Given the rendered composition is
        """
        <style>
          .Variant { display: grid; grid-template-columns: 60px 60px; }
          .card { height: 20px; }
        </style>
        <article class="Variant">
          <div class="card" style="width:44px">First</div>
          <div class="card" style="width:30px">Last</div>
        </article>
        """
      And the Template design is
        """
        Design of "Template"
          all "card" grouped by row
            first row
              first "card"
                width at least 44px
              last "card"
                width at least 44px
        """
      And the Variant design is
        """
        Design of "Variant"
          is similar to "Template"
            all "card" grouped by row
              first row
                last "card"
                  except width at least 30px instead of 44px
        """
      When the composition build checks the Default scenario
      Then the build passes
      And the Variant checks on card include 2 passes and 0 failures

  Rule: Ordered selections with the same target cannot impose incompatible bounds

    Example: The same first card in each row has contradictory bounds
      Given the rendered composition is
        """
        <article class="Variant"><div class="card">A</div></article>
        """
      And the Minimum design is
        """
        Design of "Minimum"
          all "card" grouped by row
            first "card"
              width at least 44px
        """
      And the Maximum design is
        """
        Design of "Maximum"
          all "card" grouped by row
            first "card"
              width at most 36px
        """
      And the Variant design is
        """
        Design of "Variant"
          is similar to "Minimum"
          is similar to "Maximum"
        """
      When the composition build checks the Default scenario
      Then contract resolution fails before view preparation and reports "width"

    Example: The last member of the last column has contradictory bounds
      Given the rendered composition is
        """
        <article class="Variant"><div class="card">A</div></article>
        """
      And the Minimum design is
        """
        Design of "Minimum"
          all "card" grouped by column
            last column
              last "card"
                height at least 44px
        """
      And the Maximum design is
        """
        Design of "Maximum"
          all "card" grouped by column
            last column
              last "card"
                height at most 36px
        """
      And the Variant design is
        """
        Design of "Variant"
          is similar to "Minimum"
          is similar to "Maximum"
        """
      When the composition build checks the Default scenario
      Then contract resolution fails before view preparation and reports "height"

    Example: The first row shares a constraint with every row
      Given the rendered composition is
        """
        <article class="Variant"><div class="card">A</div></article>
        """
      And the Minimum design is
        """
        Design of "Minimum"
          all "card" grouped by row
            first "card"
              width at least 44px
        """
      And the Maximum design is
        """
        Design of "Maximum"
          all "card" grouped by row
            first row
              first "card"
                width at most 36px
        """
      And the Variant design is
        """
        Design of "Variant"
          is similar to "Minimum"
          is similar to "Maximum"
        """
      When the composition build checks the Default scenario
      Then contract resolution fails before view preparation and reports "width"

    Scenario Outline: The first and last member may refer to distinct rendered cards
      Given the rendered composition is
        """
        <style>
          .Variant { display: grid; grid-template-columns: 60px 60px; }
          .card { height: 20px; }
        </style>
        <article class="Variant">
          <div class="card" style="width:44px">First</div>
          <last card>
        </article>
        """
      And the Minimum design is
        """
        Design of "Minimum"
          all "card" grouped by row
            first "card"
              width at least 44px
        """
      And the Maximum design is
        """
        Design of "Maximum"
          all "card" grouped by row
            last "card"
              width at most 36px
        """
      And the Variant design is
        """
        Design of "Variant"
          is similar to "Minimum"
          is similar to "Maximum"
        """
      When the composition build checks the Default scenario
      Then the Variant checks on card include <passes> passes and <failures> failures

      Examples:
        | last card                                            | passes | failures |
        | <div class="card" style="width:30px">Last</div>        | 2      | 0        |
        |                                                      | 1      | 1        |

  Rule: A nested ruleset omission affects only its target path in the comparison

    Example: Omit the purchase button's touch rules while keeping the cancel button's rules
      Given the rendered composition is
        """
        <article class="Variant">
          <div class="buyButton" style="width:30px;height:20px"></div>
          <div class="cancelButton" style="width:30px;height:44px"></div>
        </article>
        """
      And the MobileFirst design is
        """
        Design of "MobileFirst"
          Ruleset "Touchbutton"
            width at least 44px
            height at least 44px
        """
      And the StrategyCard design is
        """
        Design of "StrategyCard"
          its "buyButton"
            follows "Touchbutton" of "MobileFirst"
            width at least 25px
            height at most 200px
          its "cancelButton"
            follows "Touchbutton" of "MobileFirst"
        """
      And the Variant design is
        """
        Design of "Variant"
          is similar to "StrategyCard"
            its "buyButton"
              except without "Touchbutton" of "MobileFirst"
              except height at most 25px instead of 200px
        """
      When the composition build checks the Default scenario
      Then the build fails with 1 failed check
      And the Variant checks on buyButton include 2 passes and 0 failures
      And the Variant checks on cancelButton include 1 pass and 1 failure
      And the failing check reports "cancelButton requires width at least 44px"

    Example: Omitting the applied ruleset leaves the template's required button
      Given the rendered composition is
        """
        <article class="Variant"></article>
        """
      And the StrategyCard design is
        """
        Design of "StrategyCard"
          Ruleset "Touchbutton"
            width at least 44px
          its "buyButton"
            follows "Touchbutton"
        """
      And the Variant design is
        """
        Design of "Variant"
          is similar to "StrategyCard"
            its "buyButton"
              except without "Touchbutton"
        """
      When the composition build checks the Default scenario
      Then the build fails with 1 failed check
      And the failing check reports 'expected exactly one "buyButton" but found 0'

    Example: Applying the ruleset to a sibling cannot satisfy a stale omission
      Given the rendered composition is
        """
        <article class="Variant"></article>
        """
      And the StrategyCard design is
        """
        Design of "StrategyCard"
          Ruleset "Touchbutton"
            width at least 44px
          its "cancelButton"
            follows "Touchbutton"
        """
      And the Variant design is
        """
        Design of "Variant"
          is similar to "StrategyCard"
            its "buyButton"
              except without "Touchbutton"
        """
      When the composition build checks the Default scenario
      Then contract resolution fails before view preparation and reports 'at its "buyButton"'

    Example: Omit the purchase branch of a ruleset applied at the root
      Given the rendered composition is
        """
        <article class="Variant"><div class="cancelButton" style="width:44px"></div></article>
        """
      And the MobileFirst design is
        """
        Design of "MobileFirst"
          Ruleset "Touchbutton"
            its "buyButton"
              width at least 44px
            its "cancelButton"
              width at least 44px
        """
      And the StrategyCard design is
        """
        Design of "StrategyCard"
          follows "Touchbutton" of "MobileFirst"
        """
      And the Variant design is
        """
        Design of "Variant"
          is similar to "StrategyCard"
            its "buyButton"
              except without "Touchbutton" of "MobileFirst"
        """
      When the composition build checks the Default scenario
      Then the build passes
      And the Variant check on cancelButton passes
      And the Variant checks on buyButton include 0 passes and 0 failures

  Rule: Each comparison edit starts with except on the same line

    Example: A detached except block is rejected
      Given the rendered composition is
        """
        <article class="Variant"></article>
        """
      And the Template design is
        """
        Design of "Template"
          width at least 44px
        """
      And the Variant design is
        """
        Design of "Variant"
          is similar to "Template"
            except
              width at least 30px
        """
      When the composition build checks the Default scenario
      Then contract resolution fails before view preparation and reports "Expected an inline except edit"

    Example: A bare without is rejected inside an object path
      Given the rendered composition is
        """
        <article class="Variant"></article>
        """
      And the Template design is
        """
        Design of "Template"
          its "buyButton"
            width at least 44px
        """
      And the Variant design is
        """
        Design of "Variant"
          is similar to "Template"
            its "buyButton"
              without minimum width
        """
      When the composition build checks the Default scenario
      Then contract resolution fails before view preparation and reports "Expected an inline except edit"

  @scroll
  Rule: Scroll views use the requested position and preserve the initial fold

    Example: A named jump reveals a button that started below the fold
      Given the rendered composition is
        """
        <style>body { margin: 0; }</style>
        <main class="ProductPage">
          <div style="height:1500px"></div>
          <section class="purchaseSection" style="height:1200px">
            <button class="buyButton">Buy</button>
          </section>
        </main>
        """
      And the ProductPage design is
        """
        Design of "ProductPage"
          its "buyButton"
            outside viewport
            below the fold
          at "purchaseSection"
            its "buyButton"
              fully in viewport
              below the fold
          its "buyButton"
            outside viewport
        """
      When the composition build checks the Default scenario
      Then the build passes
      And the ProductPage checks on buyButton include 5 passes and 0 failures

    Example: Top and bottom are checked independently
      Given the rendered composition is
        """
        <style>html, body { overflow: auto; margin: 0; }</style>
        <main class="ProductPage">
          <header class="heading" style="height:20px">Heading</header>
          <div style="height:1800px"></div>
          <footer class="footer" style="height:20px">Footer</footer>
        </main>
        """
      And the ProductPage design is
        """
        Design of "ProductPage"
          at bottom
            its "heading"
              outside viewport
              above the fold
            its "footer"
              in viewport
          at top
            its "heading"
              in viewport
            its "footer"
              outside viewport
        """
      When the composition build checks the Default scenario
      Then the build passes
      And the ProductPage checks on heading include 3 passes and 0 failures
      And the ProductPage checks on footer include 2 passes and 0 failures

    Example: A product image spans the initial fold
      Given the rendered composition is
        """
        <style>body { margin: 0; }</style>
        <main class="ProductPage">
          <div style="height:950px"></div>
          <div class="photo" style="width:100px;height:100px"></div>
        </main>
        """
      And the ProductPage design is
        """
        Design of "ProductPage"
          its "photo"
            across the fold
            partially in viewport
            in viewport
        """
      When the composition build checks the Default scenario
      Then the build fails with 1 failed check
      And the ProductPage checks on photo include 2 passes and 1 failure

    Scenario Outline: A required named scroll target must resolve exactly once
      Given the rendered composition is
        """
        <main class="ProductPage">
          <targets>
        </main>
        <div class="purchaseSection">Outside the component</div>
        """
      And the ProductPage design is
        """
        Design of "ProductPage"
          at "purchaseSection"
            in viewport
        """
      When the composition build checks the Default scenario
      Then the build fails with 1 failed check
      And the failing check reports 'scroll target "purchaseSection" but found <count>'

      Examples:
        | targets                                                                             | count |
        |                                                                                     | 0     |
        | <div class="purchaseSection"></div><div class="purchaseSection"></div>               | 2     |

    Example: A jump restores nested scroll offsets for checks outside the block
      Given the rendered composition is
        """
        <style>body { margin: 0; }</style>
        <main class="ProductPage">
          <div class="scroller" style="height:100px;overflow:auto">
            <div style="height:1200px"></div>
            <section class="purchaseSection" style="height:20px">Purchase</section>
            <div style="height:200px"></div>
          </div>
        </main>
        """
      And the ProductPage design is
        """
        Design of "ProductPage"
          at "purchaseSection"
            its "purchaseSection"
              in viewport
          its "purchaseSection"
            outside viewport
        """
      When the composition build checks the Default scenario
      Then the build passes
      And the ProductPage checks on purchaseSection include 2 passes and 0 failures
      And the document and scroller return to the initial scroll position

    Example: A zero-height anchor at the fold is neither above nor below it
      Given the rendered composition is
        """
        <style>body { margin: 0; }</style>
        <main class="ProductPage">
          <div style="height:1000px"></div>
          <div class="anchor" style="height:0"></div>
        </main>
        """
      And the ProductPage design is
        """
        Design of "ProductPage"
          its "anchor"
            above the fold
            below the fold
        """
      When the composition build checks the Default scenario
      Then the build fails with 2 failed checks
      And the ProductPage checks on anchor include 0 passes and 2 failures

  @activation
  Rule: Control activation is observed without sending input

    Example: An enabled button can be outside the viewport
      Given the rendered composition is
        """
        <style>body { margin: 0; }</style>
        <main class="Checkout">
          <div style="height:1500px"></div>
          <button class="buyButton" onclick="this.dataset.clicked='yes'">Buy</button>
        </main>
        """
      And the Checkout design is
        """
        Design of "Checkout"
          its "buyButton"
            enabled
            outside viewport
        """
      When the composition build checks the Default scenario
      Then the build passes
      And the Checkout checks on buyButton include 2 passes and 0 failures
      And the browser has sent no click or scroll to buyButton

    Example: Native disabled state follows the fieldset and its first legend exception
      Given the rendered composition is
        """
        <main class="Checkout">
          <fieldset disabled>
            <legend><button class="legendButton">Help</button></legend>
            <button class="buyButton">Buy</button>
          </fieldset>
        </main>
        """
      And the Checkout design is
        """
        Design of "Checkout"
          its "legendButton"
            enabled
          its "buyButton"
            disabled
            enabled
        """
      When the composition build checks the Default scenario
      Then the build fails with 1 failed check
      And the Checkout check on legendButton passes
      And the Checkout checks on buyButton include 1 pass and 1 failure
      And the failing check reports "buyButton is not enabled"

    Example: A custom button can declare its disabled state
      Given the rendered composition is
        """
        <main class="Checkout">
          <div class="buyButton" role="button" tabindex="0" aria-disabled="true">Buy</div>
          <div class="helpButton" role="button" tabindex="0" aria-disabled="false">Help</div>
        </main>
        """
      And the Checkout design is
        """
        Design of "Checkout"
          its "buyButton"
            disabled
          its "helpButton"
            enabled
        """
      When the composition build checks the Default scenario
      Then the build passes
      And the Checkout check on buyButton passes
      And the Checkout check on helpButton passes

    Example: ARIA state cannot re-enable a natively disabled control
      Given the rendered composition is
        """
        <main class="Checkout">
          <button class="buyButton" disabled aria-disabled="false">Buy</button>
          <button class="helpButton" aria-disabled="true">Help</button>
        </main>
        """
      And the Checkout design is
        """
        Design of "Checkout"
          its "buyButton"
            disabled
          its "helpButton"
            disabled
        """
      When the composition build checks the Default scenario
      Then the build passes
      And the Checkout check on buyButton passes
      And the Checkout check on helpButton passes

    Example: Plain content has no activation state
      Given the rendered composition is
        """
        <main class="Checkout"><p class="summary">Cart total</p></main>
        """
      And the Checkout design is
        """
        Design of "Checkout"
          its "summary"
            enabled
            disabled
        """
      When the composition build checks the Default scenario
      Then the build fails with 2 failed checks
      And the Checkout checks on summary include 0 passes and 2 failures

    Example: An ARIA-disabled group disables its nested control
      Given the rendered composition is
        """
        <main class="Checkout">
          <div role="group" aria-disabled="true">
            <button class="buyButton">Buy</button>
            <button class="helpButton" aria-disabled="false">Help</button>
          </div>
        </main>
        """
      And the Checkout design is
        """
        Design of "Checkout"
          its "buyButton"
            disabled
          its "helpButton"
            enabled
        """
      When the composition build checks the Default scenario
      Then the build passes
      And the Checkout check on buyButton passes
      And the Checkout check on helpButton passes

  @adapter-capability
  Rule: Applicable observations require full adapter support

    Example: An inherited shaped pointer check requires full-area hit testing
      Given the rendered composition is
        """
        <main class="Page">
          <section class="Checkout"><button class="buyButton" style="clip-path: circle(40%)">Buy</button></section>
        </main>
        """
      And Page is a component without a design contract
      And the Checkout design is
        """
        Design of "Checkout"
          its "buyButton"
            enabled
            clickable
        """
      When the composition build checks the Default scenario
      Then the browser adapter reports unsupported "clickable" for Checkout in Default

    Scenario Outline: Unsupported paint geometry still requires a capability error
      Given the rendered composition is
        """
        <main class="Checkout"><button class="buyButton" style="clip-path: circle(40%)">Buy</button></main>
        """
      And the Checkout design is
        """
        Design of "Checkout"
          its "buyButton"
            <assertion>
        """
      When the composition build checks the Default scenario
      Then the browser adapter reports unsupported "<capability>" for Checkout in Default

      Examples:
        | assertion         | capability        |
        | visible           | visible           |
        | fully visible     | visible           |
        | partially visible | partially visible |

    Example: Only the active usage context requires a pointer observation
      Given the rendered composition is
        """
        <main class="Checkout"><button class="buyButton" style="clip-path: circle(40%)">Buy</button></main>
        """
      And the publisher catalog declares only mobile
      And the Checkout design is
        """
        Design of "Checkout"
          its "buyButton"
            enabled
          on mobile
            its "buyButton"
              clickable
        """
      When the composition build checks the Default scenario
      Then the build passes
      And the Checkout check on buyButton passes
      When the composition build checks the Default scenario tagged mobile
      Then the browser adapter reports unsupported "clickable" for Checkout in Default

    Example: A comparison can omit a visibility observation from its own scope
      Given the rendered composition is
        """
        <main class="Checkout"><button class="buyButton">Buy</button></main>
        """
      And the Template design is
        """
        Design of "Template"
          its "buyButton"
            enabled
            visible
        """
      And the Checkout design is
        """
        Design of "Checkout"
          is similar to "Template"
            its "buyButton"
              except without fully visible
        """
      When the composition build checks the Default scenario
      Then the build passes
      And the Checkout check on buyButton passes

  @visibility
  Rule: Visibility observes clipping and paint independently of the viewport

    Example: A carousel clips a card outside the viewport
      Given the rendered composition is
        """
        <style>body { margin: 0; }</style>
        <main class="Catalog" style="padding-top: 1600px">
          <section style="width: 25px; overflow: hidden">
            <div class="card" style="width: 100px; height: 40px; background: red"></div>
          </section>
          <div class="complete" style="width: 100px; height: 40px; background: red"></div>
        </main>
        """
      And the Catalog design is
        """
        Design of "Catalog"
          its "card"
            outside viewport
            partially visible
          its "complete"
            outside viewport
            visible
            fully visible
        """
      When the composition build checks the Default scenario
      Then the build passes
      And the Catalog checks on card include 2 passes and 0 failures
      And the Catalog checks on complete include 3 passes and 0 failures

    Scenario Outline: A later painted overlay can obscure the button
      Given the rendered composition is
        """
        <style>
          body { margin: 0; }
          button { position: absolute; left: 20px; top: 20px; width: 100px; height: 40px; }
          aside { position: absolute; z-index: 2; left: 20px; top: 20px; height: 40px; <paint> }
        </style>
        <main class="Checkout"><button class="buyButton">Buy</button></main>
        <aside></aside>
        """
      And the Checkout design is
        """
        Design of "Checkout"
          its "buyButton"
            visible
            fully visible
            partially visible
        """
      When the composition build checks the Default scenario
      Then the build fails with <failures> failed checks
      And the Checkout checks on buyButton include <passes> passes and <failures> failures

      Examples:
        | paint                                                  | passes | failures |
        | width: 45px; background: black; pointer-events: none;   | 1      | 2        |
        | width: 100px; background: black; pointer-events: none;  | 0      | 3        |
        | width: 100px; background: transparent;                 | 2      | 1        |

    Example: A hidden target has no visible area
      Given the rendered composition is
        """
        <main class="Checkout" style="opacity: 0"><button class="buyButton">Buy</button></main>
        """
      And the Checkout design is
        """
        Design of "Checkout"
          its "buyButton"
            visible
            partially visible
        """
      When the composition build checks the Default scenario
      Then the build fails with 2 failed checks
      And the Checkout checks on buyButton include 0 passes and 2 failures

    Example: Separate opaque overlays can cover the entire button together
      Given the rendered composition is
        """
        <style>
          body { margin: 0; }
          button { position: absolute; left: 20px; top: 20px; width: 100px; height: 40px; }
          aside { position: absolute; top: 20px; width: 50px; height: 40px; background: black; z-index: 2; }
        </style>
        <main class="Checkout"><button class="buyButton">Buy</button></main>
        <aside style="left: 20px"></aside><aside style="left: 70px"></aside>
        """
      And the Checkout design is
        """
        Design of "Checkout"
          its "buyButton"
            visible
            partially visible
        """
      When the composition build checks the Default scenario
      Then the build fails with 2 failed checks
      And the Checkout checks on buyButton include 0 passes and 2 failures

    Example: Generated content can paint above its host
      Given the rendered composition is
        """
        <style>
          button { position: absolute; left: 20px; top: 20px; width: 100px; height: 40px; }
          aside::after { content: ''; position: absolute; inset: 0; background: black; z-index: 2; }
        </style>
        <main class="Checkout"><button class="buyButton">Buy</button></main>
        <aside></aside>
        """
      And the Checkout design is
        """
        Design of "Checkout"
          its "buyButton"
            visible
        """
      When the composition build checks the Default scenario
      Then the browser adapter reports unsupported "visible" for Checkout in Default

    Example: A partly covered transparent box does not prove that its label is shown
      Given the rendered composition is
        """
        <style>
          button {
            position: absolute; left: 20px; top: 20px; width: 100px; height: 40px;
            appearance: none; background: none; border: none; padding: 0; text-align: left;
          }
          aside { position: absolute; left: 20px; top: 20px; width: 50px; height: 40px; background: black; z-index: 2; }
        </style>
        <main class="Checkout"><button class="buyButton">Buy</button></main>
        <aside></aside>
        """
      And the Checkout design is
        """
        Design of "Checkout"
          its "buyButton"
            partially visible
        """
      When the composition build checks the Default scenario
      Then the browser adapter reports unsupported "partially visible" for Checkout in Default

  @clickable
  Rule: The entire interaction surface must accept pointer input

    Scenario Outline: Transparent paint does not imply that pointer input reaches the button
      Given the rendered composition is
        """
        <style>
          body { margin: 0; }
          button { position: absolute; left: 20px; top: 20px; width: 100px; height: 40px; }
          aside { position: absolute; z-index: 2; left: 20px; top: 20px; width: 100px; <overlay> }
        </style>
        <main class="Checkout"><button class="buyButton" onclick="this.dataset.clicked='yes'">Buy</button></main>
        <aside></aside>
        """
      And the Checkout design is
        """
        Design of "Checkout"
          its "buyButton"
            visible
            enabled
            clickable
        """
      When the composition build checks the Default scenario
      Then the Checkout checks on buyButton include <passes> passes and <failures> failures
      And the browser has sent no click or scroll to buyButton

      Examples:
        | overlay                                            | passes | failures |
        | height: 10px;                                      | 2      | 1        |
        | height: 40px; opacity: 0;                          | 2      | 1        |
        | height: 40px; pointer-events: none;                 | 3      | 0        |

    Example: A clipped and an out-of-viewport button fail without corrective scrolling
      Given the rendered composition is
        """
        <style>body { margin: 0; } button { width: 100px; height: 40px; }</style>
        <main class="Checkout">
          <section style="width: 50px; overflow: hidden">
            <button class="preview">Preview</button>
          </section>
          <section style="padding-top: 1500px">
            <button class="buyButton" onclick="this.dataset.clicked='yes'">Buy</button>
          </section>
        </main>
        """
      And the Checkout design is
        """
        Design of "Checkout"
          its "preview"
            clickable
          its "buyButton"
            visible
            clickable
        """
      When the composition build checks the Default scenario
      Then the build fails with 2 failed checks
      And the Checkout check on preview fails
      And the Checkout checks on buyButton include 1 pass and 1 failure
      And the browser has sent no click or scroll to buyButton

    Example: An unobstructed disabled button is not clickable
      Given the rendered composition is
        """
        <main class="Checkout"><button disabled class="buyButton">Buy</button></main>
        """
      And the Checkout design is
        """
        Design of "Checkout"
          its "buyButton"
            disabled
            clickable
        """
      When the composition build checks the Default scenario
      Then the build fails with 1 failed check
      And the failing check reports "buyButton is not clickable"

    Example: A sticky header blocks the button edge at a named landing
      Given the rendered composition is
        """
        <style>
          body { margin: 0; }
          header { position: sticky; z-index: 2; top: 0; height: 12px; }
          button { display: block; width: 100px; height: 40px; }
        </style>
        <header></header>
        <main class="Checkout">
          <div style="height: 1500px"></div>
          <section class="purchaseSection">
            <button class="buyButton" onclick="this.dataset.clicked='yes'">Buy</button>
            <div style="height: 1500px"></div>
          </section>
        </main>
        """
      And the Checkout design is
        """
        Design of "Checkout"
          at "purchaseSection"
            its "buyButton"
              in viewport
              clickable
          its "buyButton"
            outside viewport
        """
      When the composition build checks the Default scenario
      Then the build fails with 1 failed check
      And the Checkout checks on buyButton include 2 passes and 1 failure
      And the failing check reports "buyButton is not clickable"
      And the browser has sent no click or scroll to buyButton

    Example: A translated button keeps its rectangular visual and interaction surface
      Given the rendered composition is
        """
        <main class="Checkout">
          <button class="buyButton" style="width:100px;height:40px;transform:translate(20px, 10px)">Buy</button>
        </main>
        """
      And the Checkout design is
        """
        Design of "Checkout"
          its "buyButton"
            visible
            clickable
        """
      When the composition build checks the Default scenario
      Then the build passes
      And the Checkout checks on buyButton include 2 passes and 0 failures

    Example: A clipped SVG cannot intercept a disjoint button
      Given the rendered composition is
        """
        <style>
          button { position: absolute; left: 20px; top: 20px; width: 100px; height: 40px; }
          svg { position: absolute; left: 0; top: 0; z-index: 2; overflow: hidden; }
        </style>
        <main class="Checkout"><button class="buyButton">Buy</button></main>
        <svg width="10" height="80"><path d="M 8 20 L 8 60" stroke="black" stroke-width="50"/></svg>
        """
      And the Checkout design is
        """
        Design of "Checkout"
          its "buyButton"
            visible
            clickable
        """
      When the composition build checks the Default scenario
      Then the build passes
      And the Checkout checks on buyButton include 2 passes and 0 failures

    Example: SVG stroke coverage can extend beyond the embedding box
      Given the rendered composition is
        """
        <style>
          button { position: absolute; left: 20px; top: 20px; width: 100px; height: 40px; }
          svg { position: absolute; left: 0; top: 0; z-index: 2; overflow: visible; }
        </style>
        <main class="Checkout"><button class="buyButton">Buy</button></main>
        <svg width="10" height="80"><path d="M 8 20 L 8 60" stroke="black" stroke-width="50"/></svg>
        """
      And the Checkout design is
        """
        Design of "Checkout"
          its "buyButton"
            clickable
        """
      When the composition build checks the Default scenario
      Then the browser adapter reports unsupported "clickable" for Checkout in Default

    Example: A fractional SVG translation near the edge cannot certify the visible area
      Given the rendered composition is
        """
        <style>
          button { position: absolute; left: 20px; top: 20px; width: 100px; height: 40px; background: red; }
          svg { position: absolute; left: 0; top: 0; z-index: 2; overflow: hidden; transform: translateX(.5px); }
        </style>
        <main class="Checkout"><button class="buyButton">Buy</button></main>
        <svg width="19.5" height="80"><path d="M 8 20 L 8 60" stroke="black" stroke-width="50"/></svg>
        """
      And the Checkout design is
        """
        Design of "Checkout"
          its "buyButton"
            visible
        """
      When the composition build checks the Default scenario
      Then the browser adapter reports unsupported "visible" for Checkout in Default

    Example: Fractionally translated paint can extend past an adjacent layout edge
      Given the rendered composition is
        """
        <style>
          button { position: absolute; left: 0; top: 20px; width: 100px; height: 40px; background: red; transform: translateX(20px); }
          aside { position: absolute; left: 0; top: 20px; width: 19.5px; height: 40px; background: black; transform: translateX(.5px); }
        </style>
        <main class="Checkout"><button class="buyButton">Buy</button></main>
        <aside></aside>
        """
      And the Checkout design is
        """
        Design of "Checkout"
          its "buyButton"
            visible
        """
      When the composition build checks the Default scenario
      Then the browser adapter reports unsupported "visible" for Checkout in Default

    Example: A nested frame can receive pointer input independently
      Given the rendered composition is
        """
        <main class="Checkout">
          <div class="buyButton" role="button" style="width: 100px; height: 40px">
            <iframe style="width: 20px; height: 30px"></iframe>
          </div>
        </main>
        """
      And the Checkout design is
        """
        Design of "Checkout"
          its "buyButton"
            clickable
        """
      When the composition build checks the Default scenario
      Then the browser adapter reports unsupported "clickable" for Checkout in Default

  @design-artifacts
  Rule: The selected Cockpit component tree supplies its own design contracts

    Example: A grandchild contract blocks the ordinary preview build without a flag
      Given the Cockpit status value owns this design
        """
        Design of "status-value"
          font size at least 900px
        """
      When I build the isolated Cockpit preview
      Then the preview is rejected for the status value font size before export

    Example: A selected component carries its design under a versioned artifact ID
      Given the Cockpit status value owns this design
        """
        Design of "status-value"
          font size at least 1px
        """
      When I package the isolated Cockpit release
      Then the status value archive alone declares and contains the original design

    Example: A grandchild cannot claim the equally frequent root of its parent
      Given the Cockpit status value owns this design
        """
        Design of "status-row"
          width at least 1px
        """
      When I build the isolated Cockpit preview
      Then the preview is rejected for the status value claiming its parent's root
