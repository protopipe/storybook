# Render every Atomic Design level and modularize Cockpit

Status: Discovery draft; proposed examples, no executable bindings or implementation claim.

As a frontend developer, I want to render every component level independently
and within Cockpit so that local stories verify reusable compositions.

Build on the component artifact contract; do not duplicate its packaging work.
The renderer supports Atom, Molecule, Organism, Template and Page. Application
is the catalog grouping above Pages. Composer remains the production Page runtime.
Cockpit extraction should follow meaningful responsibilities rather than wrappers
created solely to populate every level.

```gherkin
Feature: Render Atomic components independently and in a Page
  Rule: An Atom renders from its declared inputs
    Example: Preview the Cockpit status indicator
      Given a status-indicator Atom with its own scenario inputs
      When it is rendered independently
      Then its status is visible without hidden Cockpit data

  Rule: A Molecule composes its declared child artifacts
    Example: Preview a metric summary
      Given a metric-summary Molecule includes a status-indicator Atom
      When its declared scenario is rendered independently
      Then its value and status are visible with required resources

  Rule: An Organism renders a coherent component scenario
    Example: Preview a strategy card
      Given a strategy-card Organism has its own declared scenario
      When it is rendered independently
      Then its child content and declared visual constraints are satisfied

  Rule: A Template composes content using declared slots
    Example: Preview the Cockpit layout
      Given a cockpit-layout Template with declared slot content
      When it is rendered independently
      Then its regions contain the selected child artifacts

  Rule: A Page assembles its selected component hierarchy
    Example: Build the modular Cockpit default
      Given the Cockpit Page selects the layout and strategy-card artifacts
      When its default composition is built and rendered
      Then its existing default content and visual checks pass
      And its children remain independently identifiable through the include ABI

  Rule: Child substitutions preserve shared namespace semantics
    Example: Replace one strategy card in Cockpit
      Given the Cockpit renders three strategy-card inclusions
      When one indexed slot is substituted with a compatible alternative
      Then only that slot changes
      And the same selection holds in the adapter and dedicated Composer verification
```

The named Atom/Molecule/Template extractions are proposals, not existing artifacts.
Design must inspect Cockpit to confirm meaningful boundaries and concrete fixtures.
Define component-owned data/visual checks and inherited constraints; avoid assuming
that successful isolated rendering establishes Page-level compatibility.

Completion proposal: render one meaningful component at each level independently,
assemble the Cockpit, retain its checks and verify an indexed child replacement.
