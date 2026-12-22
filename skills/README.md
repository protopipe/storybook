# Repository Skills

Canonical, agent-neutral workflows live here. Root [AGENTS.md](../AGENTS.md)
selects the relevant workflow; [operational roles](../agents/roles.md) define
coordination and independence.

| Skill | Purpose |
| --- | --- |
| [grill-session](grill-session/SKILL.md) | Coordinate one feature through discovery, design, delivery, review and verification |
| [three-amigos](three-amigos/SKILL.md) | Independent Product, Development and Testing interviews; paired rules/examples |
| [grill-design](grill-design/SKILL.md) | Boundaries, arc42, quality targets and verification before code |
| [grill-delivery](grill-delivery/SKILL.md) | Incremental examples, Luna implementation and independent Sol review |
| [typescript-verification](typescript-verification/SKILL.md) | Actual build, Cucumber, Playwright and Compose commands |
| [architecture-docs-governance](architecture-docs-governance/SKILL.md) | Check local ADR/arc42 and upstream Noesis context |

## Provenance and adaptation

Scaffold `main` at `b0c2543` contains the four shared agent stances, but only a
placeholder skills README. Those stances were already present in Storybook.
The missing Grill workflow was found in
[protopipe-ui-composition-platform](https://github.com/protopipe/protopipe-ui-composition-platform/tree/a295d26152d54dcbc08a036252f33a8591a43dfb/skills).

The Grill/Three Amigos/Design/Delivery skills are adapted from that revision.
Storybook substitutions are explicit:

- TypeScript/Cucumber.js verification replaces Composer-local Rust commands.
- Role names describe responsibilities, not assumed model identifiers.
- Conversation follows the user's language; repository artifacts remain English.
- Missing Python pilot checkers are replaced by a documented Cucumber syntax/
  binding dry run plus the Amigos' rule/example review.
- Scope and unavailable evidence remain explicit; no phase completion is claimed
  by merely copying these instructions.

Keep reusable instructions canonical here; adapters should link rather than
copy them. No Grill Session or independent review has run as part of this setup.
