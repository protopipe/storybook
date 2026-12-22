---
name: three-amigos
description: Discover a feature through independent product, development and testing questions, then pair agreed Gherkin rules with observable examples.
---

# Three Amigos Discovery

Start with the user story, not an implementation. Reuse the supplied role,
capability and outcome; ask for missing or conflicting information.

Astra runs three independent Luna roles:

- **Product:** user value, business scope, policy and ownership.
- **Development:** boundaries, data/contracts, changeability and failure behavior.
- **Testing:** observable outcomes, edge cases, consistency and ambiguity.

Each role first receives the story and known context, without the other roles'
questions. Keep each role through the rounds. Collect all questions, group them
for the user, then return the answers to each role and ask what remains open.
Repeat until all three confirm their questions are resolved. Separate assumptions
from explicit answers; do not infer a user's answer silently or treat discovery
as a majority vote. See [role independence](../../agents/roles.md).

## Pair rules and examples

Each `Rule:` states one business condition; each `Example:` demonstrates it
through concrete observable outcomes. Every rule has at least one example, and
every example belongs to a rule. Split unrelated outcomes. Cover the normal path
and relevant boundaries/failures without turning the feature into API mechanics.

```gherkin
Rule: A saved Lab link keeps its selected revision

  Example: Publishing another revision
    Given a Lab link selects revision 1
    When a new revision is published
    Then the original link still selects revision 1
```

A rule without an example needs a concrete example. An example without a rule
needs the narrowest useful rule. Confirm the behavior with the requester and
preserve existing requirements. Existing Scenario coverage is not deleted just
to satisfy formatting; organize it with its agreed rules when that feature is
actually refined.

Return the story, decisions, unresolved questions with owners and paired Gherkin.
Do not declare Discovery complete with unanswered role questions. Syntax checks
and dry runs do not establish agreement or actual behavioral correctness.
