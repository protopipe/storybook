# Discovery-only pilot and format check

Request: “Run a discovery-only Grill Session for immutable Lab links. Stop before
editing files.” Use `tests/bdd/features/storybook/labs.feature` and arc42 as
existing evidence, not as a substitute for user answers. The Amigos should form
independent questions; Astra groups them and waits for answers.

Example discussion:

- Product: who needs the stable link, and for what review?
- Development: what is pinned, and what happens after cleanup?
- Testing: what can a visitor observe when a revision is unavailable?

A possible rule/example pair, subject to the actual answers:

```gherkin
Rule: An unavailable Lab does not silently activate a replacement

  Example: Opening a link after cleanup
    Given a saved Lab has been cleaned up
    When a visitor opens its link
    Then the visitor sees that the Lab no longer exists
    And no replacement Lab is activated
```

## Check the selected feature

After Discovery agrees on the target file, use the installed Cucumber.js parser
and binding check rather than an untracked Python script:

```sh
npm run test:bdd -- --profile focused --dry-run tests/bdd/features/storybook/labs.feature
```

Check that the intended feature/examples were selected, that the story identifies
role/capability/outcome, and that each agreed `Rule` has a concrete `Example`
with observable outcomes. Each example must belong to the rule it demonstrates.
The Amigos review meaning/coverage; the dry run checks syntax and bindings only.
New undefined bindings remain delivery work and must not be mistaken for product
failures. Use the real focused acceptance command after implementing the steps.

This pilot does not retroactively certify existing features as having completed
Grill discovery. A discovery-only session returns proposed wording and open
questions in chat and makes no file changes unless the user expands its scope.
