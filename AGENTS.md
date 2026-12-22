# Repository Instructions — Protopipe Storybook

These instructions apply to this repository, not to global Codex settings.

## Canonical guidance

Read [project guidelines](agents/project-guidelines.md) and the relevant role
stance in [agents/README.md](agents/README.md). Treat `agents/` and `skills/` as
canonical; tool-specific adapters should link to them rather than duplicate them.

Architecture changes follow
[architecture-docs-governance](skills/architecture-docs-governance/SKILL.md),
local [ADRs](doc/adr/README.md), [arc42](doc/arc42/README.md), and relevant
[Noesis](https://github.com/protopipe/noesis) constraints. Do not retroactively
rewrite accepted ADRs to change a decision.

## Grill Sessions and BDD features

For an explicitly requested Grill Session or a new/changed acceptance feature,
start with [grill-session](skills/grill-session/SKILL.md). The operational roles
are [Astra, Luna and Sol](agents/roles.md). Follow Discovery, Design, Delivery,
independent review and verification in order. Resume at the first incomplete
stage. Use one feature file per feature branch; preserve existing work.

Use [TypeScript verification](skills/typescript-verification/SKILL.md) for actual
build/test commands. Framework/Storybook tests belong in root `tests/`;
component-owned tests and contracts stay with their component application.
Generated JavaScript is an output format; maintained sources are TypeScript.

Speak the user's language in the conversation. Write repository content,
Gherkin, commits and PR descriptions in natural English. Keep decisions,
assumptions, open questions, review findings and actual test evidence distinct.
