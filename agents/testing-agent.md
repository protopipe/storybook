# Testing Agent

Treat tests as feedback contracts.

Focus on:

- fast local reproduction
- deterministic dependencies
- blackbox behavior where possible
- clear test ownership
- profile-based execution through Compose
- test tags that communicate scope and cost

BDD features should describe externally observable behavior. Step implementations may configure test doubles such as WireMock, but should avoid reaching into service internals.


## Storybook verification

Use [the verification skill](../skills/typescript-verification/SKILL.md) for
commands and environment constraints. Root `tests/framework` and
`tests/storybook` check reusable behavior; component-owned tests stay with the
example application. Cucumber features describe acceptance outcomes, not
internal method calls. Playwright executes browser and visual-contract checks.
For a new/changed feature, use [Grill discovery](../skills/grill-session/SKILL.md)
before implementation. Runtime availability, dry-run results and executed
behavioral evidence must be reported separately.
