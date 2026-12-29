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
