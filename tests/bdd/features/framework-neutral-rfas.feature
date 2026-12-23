@tooling @compiler
Feature: Compile templates to the shared rendering ABI
  As a frontend developer
  I want to compile templates to ordinary JavaScript
  So that Composer and Storybook can render components without the source framework

  Rule: Executable RFAs are independent of the template engine
    Example: Render escaped text in an isolated host
      Given an independent frontend template:
        """
        <h1>{{title}}</h1>
        """
      When I compile the template as an RFA
      Then the generated function contains no Handlebars runtime
      When I render it with the title "<Team>"
      Then the rendered HTML is "<h1>&lt;Team&gt;</h1>"

  Rule: The host controls each component inclusion
    Example: Substitute only the second card
      Given a list template with two named cards
      When the host replaces the second card
      Then the first card retains its name and only the second renders the alternative

  Rule: Unsupported expressions fail at build time
    Example: A helper without a compiler mapping
      Given an independent frontend template:
        """
        {{translate title}}
        """
      Then compilation fails with a diagnostic for the unsupported expression
