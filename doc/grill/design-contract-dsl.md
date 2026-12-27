# Design Contract DSL

Discovery is open. Scope is discovery and design only. No delivery or publication.

- Proposed story — As a component author, I want to describe design guarantees in domain language so that every composition can verify them consistently across rendering technologies.
- Branch — `feature/design-contract-dsl`, BASE_REF `origin/main`, BASE_SHA `be840efa8d2ad43392fa496d28ee5efa31b44472`.
- Reserved acceptance feature — `tests/bdd/features/design-contract-dsl.feature`. Review the [Gherkin draft](../features/design-contract-dsl.md) before promotion.
- Return the independent ADR and worked examples to “Inherited Component Invariants”. The requester supplied the parent context. No session file was found on the base branch.

## Requester constraints and preferences

### UX quality assurance

The requester describes UX as taking a quality assurance role for the frontend comparable to traditional backend QA. UX practitioners test designs in the Lab, evaluate experiments initially assigned only to the testers and provide reusable guardrails for frontend developers.

For example, UX might discover that a button is difficult to tap in a compact layout and capture a measurable minimum size in the [MobileFirst example](#round-71-documentation-example-from-the-requester). Once a component applies that ruleset, integration builds check the requirement on every rendered instance. The initial audience for an experiment does not change the scope of those checks.

[ADR 0018](../adr/0018-provide-experiment-configuration-from-labs.md) separates Lab authoring and preview from assignment by Composer. The DSL describes design guarantees. Audience selection stays with Composer.

Round 7.3 decision from the requester. Each adopting organization decides who can make UX guardrails binding and how to approve them. Protopipe prescribes no approval workflow. Once a contract applies, the same build checks and inheritance rules hold regardless of who approved it.

### Contract scope and language

Components may declare immutable invariants. Parents inherit them transitively. The build checks each rendered instance in the states and viewports chosen by the composition. Each assertion stays within its component scope.

Prefer one primary object per file, nested RSpec-like descriptions and compact domain terms. Draw on Galen experience. Keep Cucumber at the acceptance level. Exclude CSS-like syntax, loops, arbitrary code and side effects. CSS annotations could supply optional references. Translation layers should isolate technology choices.

## Round 1 decision from the requester

Ordinary Playwright and other framework tests are independent of Protopipe and may inspect anything. Design contracts run at every integration build. Their scope starts at the declaring instance and includes its entire composition subtree (option C). A parent can inspect descendant internals without an explicit export. Inheriting a child check does not widen its scope.

Parents may add checks but cannot exclude or override any inherited contract. A parent can deliberately gate an upgrade on an assumption the child never promised. That coupling can break a future integration even when the new child satisfies its own contract. Prefer resolving ambiguity in the child that owns the relevant guarantee.

## Round 2 decision from the requester

All three roles received the clarification. Product and development raised object identity across versions and repeated instances. Testing raised missing and multiple matches.

Object descriptions express cardinality through natural language (option C). Quantifiers should express design and UX requirements independently of implementation details. The following phrases illustrate semantics. Round 13.3 establishes exact quoted object names.

- `its "title"` requires exactly one title per card. In the example adapted from the [Cockpit contract](../../services/examplefrontendapplication/contracts/cockpit-visual.contract.json), two titles in one card and none in another violate the rule in both cards.
- `optional "subtitle"` permits zero or one subtitle per card.
- `each "action"` applies the property to every action in the current scope. Round 10 reserves `all "action"` for group properties.

## Round 3 decision from the requester

Universal quantification always succeeds on an empty set. A card with no actions satisfies “each action is at least 44 px high”. If the contract also requires at least one action, only that existence requirement fails. How to display zero matches remains open.

## Round 4 decisions and proposals

Should a name such as “minimum touch target size” label a local guarantee, or can other contracts reuse its definition? In either case a parent cannot replace a child's guarantee by using the same name. How to distinguish same-name checks in reports remains open.

The requester proposed distinguishing an invariant from a ruleset or invariant set, drawing on RSpec shared examples. Candidate semantics for discussion:

- An invariant names one UX guarantee that may require several measurements.
- A ruleset groups guarantees for a role. Each object that follows the ruleset takes on those guarantees in its own scope. Existing child guarantees still apply independently.

The requester confirmed natural singular and plural agreement and complex rulesets. Use `each "action" follows` for individual checks (round 10). A dialog ruleset can describe its title, close action and other nested objects.

## Round 5 discovery

The requester suggested representing object contracts internally as rulesets during composition. Candidate design: use a common rule representation and preserve the original declaration and instance scope. When a grid renders two cards, each card's contract binds automatically to that card. A title in the first card cannot satisfy the second card's title requirement.

The requester wants object designs to be reusable as comparison references for experiments. Use `Design of` for an object, `is similar to` for comparison and `except` for explicit deviations. Keep `follows` for rulesets. Publication and visibility defaults remain open.

## Round 6 discovery

Requester example with normalized indentation:

```text
Design of "TouchtestCardWithSmallerSurface"
  is similar to "StrategyCard"
    except
      width at least 30px
```

Proposed interpretation consistent with [arc42 on experimental substitution](../arc42/01-introduction.md): the experiment is a distinct variant. An exception replaces only the corresponding requirement in the comparison. The original design, contracts of actual rendered children and independent parent constraints remain binding in their respective scopes.

### Round 6.1 decision from the requester

An exception replaces only the matching predicate on the same object (option B). Given a reference width of at least 44 px and at most 320 px, the variant permits 30 px through 320 px inclusive. A width of 30 px satisfies the variant's width rules and 321 px violates the retained maximum.

### Round 6.2 decision from the requester

Each exception must match exactly one predicate in the referenced scope. Zero or multiple matches fail the build. This makes stale or ambiguous exceptions visible during automated dependency updates from Renovate or Dependabot. For example, removing the minimum width while retaining the maximum leaves the variant's exception without a target and fails the build.

### Round 6.3 decision from the requester

Both forms require exactly one matching predicate. The short form ignores the template's value. The optional `instead of` clause checks the declared value of that predicate before replacement.

| Template minimum | `width at least 30px` | `width at least 30px instead of 44px` |
| --- | --- | --- |
| 44 px | Variant minimum 30 px | Variant minimum 30 px |
| 48 px | Variant minimum 30 px | Build fails |
| Missing or ambiguous | Build fails | Build fails |

### Round 6.4 decision from the requester

`is similar to` compares the fully resolved template design, including transitively referenced rulesets. Moving a minimum width from the object into `Touch Target` leaves the comparison and exception unchanged. The original ruleset and contracts of rendered components remain intact.

Design suggestion from the requester: resolve rulesets on the design object and retain declaration sources as metadata or comments. An unqualified comparison ignores origin. Keep source information for selective reuse, qualified exceptions and diagnostics (rounds 6.5 and 8).

### Round 6.5 decision from the requester

The requester needs selective reuse through `follows` as an alternative to comparing an entire design. Preserve named rulesets and their references, and derive a resolved view for `is similar to`. See round 8 for duplicate handling.

Both `follows "Typography"` and `follows "Typography" of "StrategyCard"` are supported. A `Design of` block provides a namespace for its rulesets. The qualified reference depends on the named ruleset remaining part of that design. Removing it breaks the reference even if another design provides a ruleset with the same name.

### Round 7 decision from the requester

Declaring a ruleset creates no obligation by itself (option B). Authors select its target with `follows` or `follow`. A card can declare a touch target ruleset and apply it only to its actions. Automatic inheritance of component contracts remains unchanged.

### Round 7.1 documentation example from the requester

A UX designer defines a reusable touch target in a component called `MobileFirst`. The component owns the design and supplies no HTML, CSS or JavaScript. The dimensions below are illustrative.

```text
Design of "MobileFirst"
  Ruleset "Touchbutton"
    width at least 44px
    height at least 44px
```

In a separate file, a frontend developer applies the ruleset to a button.

```text
Design of "MyTouchButton"
  follows "Touchbutton" of "MobileFirst"
```

The reference depends on the declaration. `MobileFirst` can provide it without using it. The integration build measures each rendered `MyTouchButton` in the states and viewports selected by the composition. A 44 × 40 px button fails the height requirement. There is no `MobileFirst` instance to measure.

### Round 7.2 decision from the requester

The DSL uses domain names only. The consuming component's manifest maps names such as `MobileFirst` to dependencies. Dependency management resolves versions and the build checks reference integrity. Package identifiers, versions and registry locations stay outside the DSL.

### Round 8 decision from the requester

For an unqualified exception in `is similar to`, identical requirements in the same scope and conditions count as one match. If both `Touch Target` and `Accessibility` require a minimum width of 44 px, the variant can replace that shared minimum with 30 px. Both original rulesets remain separately addressable through `follows`.

### Round 8.1 decision from the requester

The build rejects an ineffective source-specific exception during contract resolution, before rendering. If the variant lowers only the `Touch Target` minimum from 44 px to 30 px while `Accessibility` still requires 44 px, the effective minimum stays at 44 px. Even a button that would render at 48 px cannot make this contract valid. The syntax for selecting a source remains open.

### Round 8.2 decision from the requester

Contract resolution fails if a remaining invariant blocks an explicit exception. The author must explicitly address every blocking requirement in the template. For example, lowering one minimum from 44 px to 30 px while another still requires 36 px fails because the requested 30 px remains forbidden. Both minimums can be satisfied at 36 px, so checking only for an impossible design would miss this error.

Proposed resolution semantics: match all exceptions against the same template, then check the resulting variant as a whole. Replacing both minimums with 30 px permits the requested width regardless of declaration order. Exceptions never remove inherited checks on rendered components.

### Round 8.3 decision from the requester

Within `is similar to`, a variant may replace a predicate, omit an individual predicate without replacement (`without minimum width`), or omit an entire ruleset (`without "Touch Target" of "MobileFirst"`). These exceptions apply only to the comparison. They cannot disable an explicit `follows` obligation of the variant or an inherited component contract.

### Round 8.4 decision from the requester

Omitting a ruleset removes only its contribution to the comparison. Suppose Touch Target requires a minimum width and height of 44 px and Accessibility independently requires a minimum width of 44 px. Omitting Touch Target succeeds. The minimum height disappears and Accessibility still requires the 44 px minimum width. A 40 px wide button therefore fails the width check at integration.

### Round 9 decision from the requester

Ruleset references bind lexically in the declaring design. Assertions run against the object where the ruleset is applied. When MyTouchButton follows MobileFirst's Touchbutton, the nested reference to Spacing resolves in MobileFirst and requires at least 12 px of padding on MyTouchButton.

Declaring a local Spacing minimum of 8 px has no effect by itself. Applying it explicitly adds a second independent requirement. With 10 px of padding the local check passes and the MobileFirst check fails. At 12 px both pass.

### Round 9.1 decision from the requester

Ruleset identity and application scope determine the target. The DSL has no syntax for selecting an inclusion path. If Touchbutton and Brand both apply MobileFirst's Spacing to the same object under identical conditions, `without "Spacing" of "MobileFirst"` removes both contributions in the comparison. Omitting Touchbutton alone leaves Spacing active through Brand.

### Round 10 decision from the requester

Use `each` for individual properties and `all` for collective properties (option B).

```text
Design of "ActionBar"
  each "action"
    width at least 44px
  all "action"
    same width
    equally spaced
```

Three actions measure 44, 48 and 44 px wide. Each meets the 44 px minimum, but the group fails the equal-width requirement.

### Round 10.1 decision from the requester

Collective comparisons pass when the group contains no counterexample. Zero or one action satisfies `same width` and `not overlapping`. Two actions have only one gap, so `equally spaced` passes as well. Authors state minimum counts separately. With two actions, only `at least three "action"` fails in a contract that also requires equal spacing.

### Round 10.2 direction from the requester

Support `grouped by row` and `grouped by column` for wrapping layouts without requiring wrapper elements. Avoid `each row` as the grouping syntax. See round 11 for context tags.

### Round 10.3 decision from the requester

Use `first` and `last` directly with the noun that identifies the selection level (option B). The grouping block exposes ordered groups and members.

```text
Design of "StrategyGrid"
  on mobile
    all "card" grouped by row
      first "card"
        width at least 44px
      first row
        each "card"
          height 40px
```

Given visual rows [A, B, C] and [D, E] in left-to-right reading order, the proposed width check targets A and D, and the height check targets A, B and C. A group exists only within its grouping block. Confirm selection scope, ordering and how to handle ambiguous layouts. In particular, grouping by identical top coordinates could hide a misaligned card from an alignment check.

### Round 11 decisions from the requester

Devices are reusable technical profiles. The composition selects context and state combinations for execution. A context describes a usage situation, including a viewport and tags. A tagged block such as `on mobile` applies in every selected context carrying that tag. The [Playwright configuration](../../playwright.config.ts) and [Cockpit breakpoint test](../../services/examplefrontendapplication/test/browser/cockpit.spec.ts) illustrate why a 390 px viewport alone does not identify a mobile device.

For example, Desktop Fullscreen carries `desktop`, Desktop with Splitview carries `desktop` and `compact`, and Mobile Portrait carries `mobile` and `compact`. An `on compact` rule applies to both Splitview and Mobile Portrait. Splitview must also satisfy every `on desktop` requirement.

### Round 11.3 decision from the requester

A composition may target fewer contexts than a reusable component. A back-office application selecting only Desktop Fullscreen and Desktop with Splitview checks inherited `on desktop` rules in both and `on compact` rules in Splitview. Its inherited `on mobile` block remains intact and is reported as untested for this build. Lack of a selected mobile context does not fail the build. An unknown tag such as `moblie` is a reference error.

### Round 11.4 decision from the requester

Device profiles and usage contexts can be shared and versioned independently as Protopipe artifacts. The [getting started guide](../design-contracts-getting-started.md) recommends starting with the audience's devices and ways of working and keeping those definitions separate.

### Rounds 11.5 and 11.6 decisions from the requester

Contexts declare tags. Identical names denote the same tag across catalogs. There are no aliases, implicit translations or separate tag artifacts. Framework providers can supply baseline catalogs. Providers should document their vocabulary because the build cannot detect differences in intent behind identical names.

The component build validates tag references against its available context catalogs. The Page selects contexts for execution. A valid `mobile` reference remains valid when a Page selects only desktop contexts.

### Round 12.1 decision from the requester

The composition shares one usage context across all rendered instances. Each instance has its own state. In Desktop with Splitview, one card can be ready, another loading and a third in error. Each must meet the common requirements and its applicable state requirements. A title on the ready card cannot satisfy a missing error message on another card.

### Round 12.2 direction from the requester

The requester prefers matching a named scenario for each component instance. A story connects individual cases. For example, a Page step can select the Selected scenario for one card and Default for its siblings. A missing visual selection marker must not prevent the Selected check from running.

### Round 12.3 terminology confirmed by the requester

Use Scenario for a named situation, State for the condition it represents, Render for the concrete output in a usage context and Story for the sequence connecting scenarios through actions and events. A story step references a scenario. The DSL matches the instance's scenario name.

The [component feature draft](../features/atomic-rendering-and-cockpit-modularization.md) already describes independently rendered scenarios. The [current service](../../services/storybook/README.md) stores ordered state IDs. Reconcile [arc42 §4.2](../arc42/04-solution-strategy.md) and [§8.4](../arc42/08-cross-cutting-concepts.md#84-scenarios-and-backend-contract-candidates), which include event sequences in scenarios, during design.

### Round 12.4 decision from the requester

The Scenario owns the test data. Render the same invoice with 100 line items in Desktop Fullscreen and Desktop with Splitview using identical inputs. Reconcile the older use of context in [arc42 QG-2](../arc42/01-introduction.md#qg-2-explicit-context) during design.

### Round 12.5 decision from the requester

A parent scenario can reference a named child scenario per instance and supply concrete test data for it. For example, the grid selects Selected for card A with the title “Digital Transformation” and Default for card B with the title “Operational Excellence”. Both cards retain their common checks and run their own scenario-specific checks.

### Round 12.6 decision from the requester

Developers are responsible for keeping test data consistent with the selected scenario. Omit the proposed `requires` and `defaults` mechanism. The design contract still checks the rendered result for the named scenario. Provider contract tests can reveal service incompatibilities, but a provider may legitimately accept either value of `selected`.

The requester chose a [documentation warning](../design-contracts-getting-started.md#override-a-child-components-test-data) for overrides of child scenario data. No additional build warning or input validation is required.

### Round 13.1 decision from the requester

For HTML, `Design of "ActionBar"` identifies the primary object through a matching class on its root. Each rendered root bounds a separate instance scope. HTML classes suffice to declare inner design objects without a separate registry or stylesheet rules. The DSL retains domain names.

The [StrategyCard template](../../services/examplefrontendapplication/src/organisms/strategy-card/v1/index.hbs) currently uses `card` on the root and `title` inside several wrappers. A design named StrategyCard would require a matching root class or an adapter mapping for existing markup.

### Round 13.2 decision from the requester

Unqualified lookup stops at nested component boundaries. Ordinary markup wrappers do not create component scopes. A grid's own title is independent of its cards' titles. If the grid title is missing, a card title cannot satisfy the requirement. Authors can traverse into a card explicitly.

### Round 13.3 decision from the requester

Object references use double quotes and the exact identifier for every quantifier. Geometric groups remain unquoted. For example, `first row` selects a visual group and `first "row"` selects an object by name.

```text
Design of "StrategyGrid"
  its "title"
    font size at least 24px
  each "StrategyCard"
    its "title"
      font size at least 16px
  all "StrategyCard" grouped by row
    same height
```

The existing card template uses both `clusters` for a wrapper and `cluster` for individual items. Inferring plurals would make this ambiguous.

### Round 13.4 scope decision

The requester considers mandatory cross-scenario proof of object names too costly for the current benefit. Resolve inner object names within the current rendered instance and apply the declared cardinality. No extra scenario runs or template index are required. A typo yielding zero matches can pass silently under `optional`, `each` or `all`. A required singular reference or an explicit minimum count fails on zero matches. A failed adapter lookup is distinct from a successful lookup returning zero matches.

### Round 14.1 direction from the requester

Include side-effect-free UX checks. The priority example is a purchase CTA that must remain visible and clickable across integrations. Use a required singular target so a missing button fails.

```text
Design of "Checkout"
  its "buyButton"
    visible
    clickable
```

### Round 14.2 decision from the requester

Keep `visible` and `in viewport` separate. A position outside the current viewport alone does not make an element fail `visible`. The requester also wants above/below-the-fold checks and the ability to scroll or jump to a named element.

### Round 14.3 decision and design principles from the requester

Use `at` for a declarative scroll reference. Tests should strengthen the design. Start with few high-value checks and turn regressions discovered late into focused integration checks. See the [purchase button example](../design-contracts-getting-started.md#turn-a-late-regression-into-an-earlier-check).

The [current deep links](../../services/storybook/README.md) identify a Story or Lab revision. Open question: should the check observe the actual landing position of a deep link even when a sticky header obscures the target?

### Round 14.4 decision from the requester

Reproducing a failed design assertion by deep link and explaining it in domain language are architecture goals. The requester cited AssertJ and Spock as references for readable diagnostics. See the [illustrative purchase failure](../design-contracts-getting-started.md#proposed-failure-message).

### Round 14.5 decision from the requester

Report the failed assertion in one sentence and provide a reproducible Storybook link. Keep diagnostics inside the component scope. No external blocker identification or automatic cause analysis is required.

Future integration only. Storybook cannot yet replay a failed design check. The requester wants CI/CD links to support a configurable Storybook address. One proposal is to configure the Storybook base URL for report links separately from the test server address. Local runs can use localhost. CI links use the configured Storybook deployment, including its path prefix. Both links must identify the same retained revision, scenario, context, scroll target and instance. Changing the base URL alone cannot make a local revision available on another server.

### Further proposals for discussion

Record the fold at the bottom of the initial viewport before any test movement. Classify elements by their initial bounds. An element crossing the fold is neither fully above nor fully below it. A button initially below the fold can be in the current viewport after scrolling without changing its initial classification.

Keep assertions observational. A story runner could scroll to a target or jump directly to it and expose the resulting view for checks. Alternatively, a contract could request isolated views prepared by the runner. Checking a sticky CTA before and after a jump provides no evidence about intermediate positions.

A transparent overlay can leave the button visible while intercepting pointer input. Proposed scope rule: evaluate whether the button can receive input in the composition without exposing external elements to the contract. A successful hit test cannot establish that the checkout handler works.

## Discovery checkpoint after round 14

The requester confirmed the core behavior across 14 topic rounds. The [acceptance draft](../features/design-contract-dsl.md) traces eight rules to their rounds. Its examples are review material. The three Amigos found no blockers for the first two examples. Their review also identified missing preconditions in the comparison examples. Those now state which rulesets apply to the same object under identical conditions.

### Return to Inherited Component Invariants

Start with the first rule in the draft. A Page inherits each rendered grandchild's checks even when the intermediate grid has no contract. A parent can add stricter checks or inspect a child through an explicit scope. It cannot disable or weaken a child's checks. Template exceptions belong to a separate variant. The composition selects usage contexts and scenarios, each instance resolves its own scenario, and an out-of-scope tag leaves a valid requirement untested. These are the handoff points for the parent session. Its record has not been located or updated.

### Decisions still needed

- **Requester and UX, next example.** A transparent overlay outside Checkout intercepts input at the actual landing position of a deep link. Should `clickable` fail there without corrective scrolling? Keep the diagnostic limited to the button and the link. Define partial visibility, clipping, the fold and whether intermediate scroll positions need coverage.
- **Requester and UX.** For wrapping layouts, agree how to order and group cards when visual order differs from document order or a shifted card overlaps two rows. Define tolerances and the result of selecting first or last from an empty group.
- **Requester and component authors.** Confirm standalone invariant reuse, design publication defaults and the expected outcome when a scroll target is missing or ambiguous.
- **Architecture review.** Specify syntax, binding and error boundaries, identity of repeated instances, packaging of UX-only artifacts, source-qualified exceptions, scenario terminology and adapter capabilities. Storybook replay remains future integration work.

## Design handoff

Prepare a separate ADR and reconcile arc42 chapters 1, 4, 8 and 10 with the agreed terms. Review [ADR 0010](../adr/0010-use-playwright-for-browser-and-visual-contract-tests.md), [quality requirements](../arc42/10-quality-requirements.md) and the linked Noesis constraints. Agree on measurable quality targets and verification before implementation. No ADR, arc42 change, design approval, step definitions or runtime changes have been made in this session.

The repository-pinned Cucumber Gherkin parser parsed and compiled the draft into 23 examples under 8 rules. Each rule has examples. No binding check, behavioral test or browser test has run.
