# 02 Constraints

This chapter lists constraints that shape the architecture independently of
individual feature decisions. They are treated as boundaries for solution
design, implementation strategy, and validation slices.

## 2.1 Technical Constraints

- Kubernetes is the primary deployment and orchestration platform.
- Configuration must be declarative and resource-based, preferably through
  Custom Resource Definitions (CRDs) where platform-level configuration is
  required.
- Runtime components must be deployable and operable independently.
- The frontend platform must not require a shared frontend framework baseline.
- Rendering must support pure server-side execution:

  ```text
  template(data) -> html
  ```

- Storybook-based validation must not assume that all frontend fragments use
  the same implementation framework.
- Architecture artifacts must remain inspectable and automation-friendly,
  preferably as Markdown, YAML, JSON, or generated text-based formats.

## 2.2 Organizational Constraints

- Development follows a GitLab-based workflow with feature branches and CI
  pipelines.
- Teams are autonomous and own their frontend fragments.
- Architecture must support dozens to hundreds of specialized frontend
  developers.
- Experiments are often owned by product or management roles, not engineering
  teams.
- The documentation structure must support cross-functional collaboration
  between product, architecture, frontend, backend, UX, QA, DevOps, and AI
  workflows.
- Architectural decisions, assumptions, risks, and invariants must be explicit
  enough to be reviewed asynchronously.

## 2.3 Legal And Governance Constraints

- The project core must remain open and prevent proprietary forks.
- All improvements to the core must be eligible to flow back upstream.
- Monetization is expected through consulting, integration, training, and
  governance, not through licensing fees.
- Core mechanisms should be documented in a way that allows independent
  implementations without weakening Protopipe invariants.

## 2.4 Protopipe-Specific Constraints

- No frontend composition without enforceable inherited design constraints.
- No design deviation without artifact substitution.
- No visual override without explicit experiment artifact.
- No backend contract without validated frontend context.
- No experiment without stable invariants.

These constraints are derived from the Protopipe mechanics and are especially
relevant for Storybook as an executable specification and quality component.
