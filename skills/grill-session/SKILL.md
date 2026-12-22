---
name: grill-session
description: Coordinate one Gherkin feature through independent Three Amigos discovery, architecture design, incremental delivery, Sol review and measured verification.
---

# Grill Session

Astra coordinates using [the operational roles](../../agents/roles.md).
This workflow is adapted from the Composer repository; Storybook-specific
execution is TypeScript/Cucumber.js. Installing the workflow does not start it.

## Start or resume

1. Start from “As a [role], I want to [action], in order to [outcome].” Reuse the
   user's meaning and clarify missing information. Identify one target under
   `tests/bdd/features/` and the session's requested scope (discovery-only,
   design-only, or complete delivery). Do not implement during discovery-only work.
2. Inspect the worktree and existing branches. Preserve unrelated edits. For a
   new feature, use one branch/worktree per feature file. Fetch the agreed base
   once; record its ref as `BASE_REF` and resolved commit as `BASE_SHA`. Resume a
   matching branch when present. Do not silently refresh the base mid-session.
   Existing uncommitted work must not be discarded or mixed into an unrelated PR.
3. Maintain a concise session record: story, branch/base, feature path, answered
   questions with sources, assumptions, unresolved questions/owners, next example,
   arc42/ADR links, review findings and executed checks. On resume, compare it
   with the diff and repeat any stage invalidated by changes.

## Run in order

- **Discovery:** follow [Three Amigos](../three-amigos/SKILL.md). Run three separate
  Luna roles with independent initial context. Astra presents grouped questions
  to the user and returns the answers to all roles. Write paired rules/examples
  only when the relevant questions have explicit answers. Preserve existing
  coverage; use the [pilot and format check](pilot.md).
- **Design:** follow [Grill Design](../grill-design/SKILL.md). Agree on boundaries,
  measurable quality criteria and verification before coding. Update arc42 on the
  feature branch. Return newly discovered behavior questions to Discovery.
- **Delivery:** follow [Grill Delivery](../grill-delivery/SKILL.md). Luna implements
  one example or refactoring at a time. Sol reviews independently. Record real
  test/review/measurement evidence; unavailable checks remain explicitly open.
- **Publish:** when the session scope authorizes publication and checks pass,
  inspect `git diff --name-status "$BASE_SHA"...HEAD -- '*.feature'`; it must name
  only the intended feature. Check the complete diff and uncommitted work. Push
  and create one English PR against `BASE_REF` with the agreed story, rules,
  design links, challenges, review outcome, commands/results and residual risks.
  Verify the PR link; leave merging to the maintainer. Do not fabricate a PR or
  claim publication if it was not requested or performed.

## Delegate

Give each agent only the paths, context and evidence needed for its assigned
role. Resolve models according to [roles](../../agents/roles.md); do not treat
Luna or Sol as guaranteed model IDs. Avoid concurrent writes to the same file.

> Luna: implement the next agreed example. Start with its step bindings and run
> the focused check. Report the observed failure before changing production code.

> Sol: review this revision against the agreed rules, design, next examples and
> test evidence. Return actionable findings or explicit approval.
