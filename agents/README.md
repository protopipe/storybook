# Agent Guidance

This folder is the canonical source for AI-agent guidance in this project.

Tool-specific files for Codex, Copilot, Claude, or other agents should reference these documents instead of duplicating their content.

## Files

- `project-guidelines.md`: shared project rules and Noesis alignment
- `architecture-agent.md`: architectural review stance
- `testing-agent.md`: validation and test-design stance
- `documentation-agent.md`: documentation and ADR stance


## Operational roles and entrypoint

- [roles.md](roles.md): Astra coordination, three independent Luna perspectives,
  Luna implementation and independent Sol review.
- [AGENTS.md](../AGENTS.md): repository-local entrypoint for Codex and compatible
  agents; it references these canonical guides.
- [skills index](../skills/README.md): Grill lifecycle and verification workflows.

The four review stances originated in Scaffold. The operational Grill workflow
comes from Composer and is adapted to Storybook's TypeScript stack. Role names
must not be confused with hard-coded model IDs.
