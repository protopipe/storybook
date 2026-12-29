# Design Contract DSL

Discovery decisions through round 18.12 are recorded. Architecture consolidation is in review.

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

Components explicitly define stable invariants. Design contracts are optional. Parents inherit applicable design checks transitively. The build checks each rendered instance in the states and viewports chosen by the composition. Each assertion stays within its component scope.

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

The requester wants object designs to be reusable as comparison references for experiments. Use `Design of` for an object, `is similar to` for comparison and `except` for explicit deviations. Keep `follows` for rulesets. Round 17.2 resolves design and ruleset visibility.

## Round 6 discovery

Requester example updated to the current inline exception syntax.

```text
Design of "TouchtestCardWithSmallerSurface"
  is similar to "StrategyCard"
    except width at least 30px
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

The build rejects an ineffective source-specific exception during contract resolution, before rendering. If the variant lowers only the `Touch Target` minimum from 44 px to 30 px while `Accessibility` still requires 44 px, the effective minimum stays at 44 px. Even a button that would render at 48 px cannot make this contract valid. Round 18.10 defines the source syntax.

### Round 8.2 decision from the requester

Contract resolution fails if a remaining invariant blocks an explicit exception. The author must explicitly address every blocking requirement in the template. For example, lowering one minimum from 44 px to 30 px while another still requires 36 px fails because the requested 30 px remains forbidden. Both minimums can be satisfied at 36 px, so checking only for an impossible design would miss this error.

Proposed resolution semantics: match all exceptions against the same template, then check the resulting variant as a whole. Replacing both minimums with 30 px permits the requested width regardless of declaration order. Exceptions never remove inherited checks on rendered components.

### Round 8.3 decision from the requester

Within `is similar to`, a variant may replace a predicate, omit an individual predicate without replacement (`except without minimum width`), or omit an entire ruleset (`except without "Touch Target" of "MobileFirst"`). These exceptions apply only to the comparison. They cannot disable an explicit `follows` obligation of the variant or an inherited component contract.

### Round 8.4 decision from the requester

Omitting a ruleset removes only its contribution to the comparison. Suppose Touch Target requires a minimum width and height of 44 px and Accessibility independently requires a minimum width of 44 px. Omitting Touch Target succeeds. The minimum height disappears and Accessibility still requires the 44 px minimum width. A 40 px wide button therefore fails the width check at integration.

### Round 9 decision from the requester

Ruleset references bind lexically in the declaring design. Assertions run against the object where the ruleset is applied. When MyTouchButton follows MobileFirst's Touchbutton, the nested reference to Spacing resolves in MobileFirst and requires at least 12 px of padding on MyTouchButton.

Declaring a local Spacing minimum of 8 px has no effect by itself. Applying it explicitly adds a second independent requirement. With 10 px of padding the local check passes and the MobileFirst check fails. At 12 px both pass.

### Round 9.1 decision from the requester

Ruleset identity and application scope determine the target. The DSL has no syntax for selecting an inclusion path. If Touchbutton and Brand both apply MobileFirst's Spacing to the same object under identical conditions, `except without "Spacing" of "MobileFirst"` removes both contributions in the comparison. Omitting Touchbutton alone leaves Spacing active through Brand.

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

Given visual rows [A, B, C] and [D, E] in left-to-right reading order, the proposed width check targets A and D, and the height check targets A, B and C. A group exists only within its grouping block. Round 16.1 confirms selection within rows and visual reading order. Round 16.3 covers ambiguous row membership. In particular, grouping by identical top coordinates could hide a misaligned card from an alignment check.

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

The [current deep links](../../services/storybook/README.md) identify a Story or Lab revision. Round 15.2 resolves how to check the landing position.

### Round 14.4 decision from the requester

Reproducing a failed design assertion by deep link and explaining it in domain language are architecture goals. The requester cited AssertJ and Spock as references for readable diagnostics. See the [illustrative purchase failure](../design-contracts-getting-started.md#proposed-failure-message).

### Round 14.5 decision from the requester

Report the failed assertion in one sentence and provide a reproducible Storybook link. Keep diagnostics inside the component scope. No external blocker identification or automatic cause analysis is required.

Future integration only. Storybook cannot yet replay a failed design check. The requester wants CI/CD links to support a configurable Storybook address. One proposal is to configure the Storybook base URL for report links separately from the test server address. Local runs can use localhost. CI links use the configured Storybook deployment, including its path prefix. Both links must identify the same retained revision, scenario, context, scroll target and instance. Changing the base URL alone cannot make a local revision available on another server.

## Discovery checkpoint after round 14

The requester confirmed the core behavior across 14 topic rounds. The [acceptance draft](../features/design-contract-dsl.md) traces eight rules to their rounds. Its examples are review material. The three Amigos found no blockers for the first two examples. Their review also identified missing preconditions in the comparison examples. Those now state which rulesets apply to the same object under identical conditions.

### Return to Inherited Component Invariants

Start with the first rule in the draft. A Page inherits each rendered grandchild's checks even when the intermediate grid has no contract. A parent can add stricter checks or inspect a child through an explicit scope. It cannot disable or weaken a child's checks. Template exceptions belong to a separate variant. The composition selects usage contexts and scenarios, each instance resolves its own scenario, and an out-of-scope tag leaves a valid requirement untested. These are the handoff points for the parent session. Its record has not been located or updated.

### Round 15.1 decision from the requester

Scope limits which objects a contract can address. It can observe how the composition affects its own objects. External objects remain inaccessible to the contract and absent from diagnostics.

Use `enabled` and `disabled` for the control's activation state. `clickable` requires an enabled control that can receive pointer input in the composition. A transparent overlay intercepting all input can leave the button visible and enabled while breaking clickability. Check this without clicking or invoking a handler. The assertion makes no guarantee about checkout logic.

### Round 15.2 decision from the requester

Assertions observe the prepared state without changing it. With `at`, the runner prepares the actual landing position. Without `at`, checks use the current position. Neither case permits corrective scrolling. All assertions for that view observe the same position.

A required `clickable` check fails the build when a sticky header intercepts input over the entire button after a jump. It also fails when the button is entirely outside the viewport, even if ordinary scrolling would reveal it. In the latter case `visible` can still pass.

### Round 15.3 decision from the requester

At the observed position, `clickable` requires pointer input to reach the enabled control across its entire intended interaction area. Blocking even part of that area fails the build, including when the center remains accessible. Minimum touch target size is a separate open question.

### Round 15.4 decision from the requester

`visible` and `fully visible` are synonyms. Both require full visibility. Use `partially visible` when some but less than all of the object is shown, as with a preview of the next product in a carousel. Clipping by the carousel counts. The position of the viewport alone does not change these results.

### Round 15.5 decision from the requester

`in viewport` and `fully in viewport` both require the entire object to be inside the current viewport. `partially in viewport` requires some but less than all of the object to be inside. `outside viewport` requires the whole object to be outside.

The fold is the bottom edge of the initial viewport for the rendered scenario and context. Classify the object's initial bounds before any test movement. Use `above the fold` or `below the fold` for objects entirely on one side and `across the fold` for objects spanning both sides. Scrolling or jumping changes the current view and preserves the initial classification.

### Round 15.6 decision from the requester

Use `at top`, `at bottom` and `at "object"` for explicit scroll positions. Checks without `at` still observe the current view. The DSL has no keyword for continuous or range checks and never samples intermediate positions implicitly. This keeps the number of requested views independent of page length. Passing checks at both ends gives no guarantee between them. Teams can exercise scrolling in independent framework tests.

### Round 16.1 decision from the requester

Within `all "card" grouped by row`, select `first "card"` and `last "card"` separately in every visual row. Follow the reading direction of the rendered group independently of document order. In horizontal layouts the first card is the leftmost for LTR and the rightmost for RTL. The last card is at the opposite end.

### Round 16.2 decision from the requester

Resolve the selected cards within the current scope before grouping. Two adjacent instances of StrategyGrid each run their own contract over their own cards. Both instances are checked even when their rows share vertical coordinates.

Use sufficient vertical overlap to group cards by row. Requiring identical top edges would hide alignment defects. A shifted card can remain in the row and fail `aligned top`. Round 16.3 addresses membership when a card spans two rows.

### Round 16.3 decision from the requester

Within a single `grouped by row` block, each selected object must belong to exactly one row. If a card spans two rows and cannot be assigned uniquely, grouping fails the build before assertions on those rows run. The diagnostic identifies the ambiguous card. This constraint applies only when the contract requests row grouping.

### Round 16.4 decision from the requester

Any positive overlap qualifies along the grouping axis. Compare vertical spans for rows and horizontal spans for columns. Even a fraction of a pixel counts. Spans that only touch at an endpoint have zero overlap. Round 16.3 still requires unique row membership.

### Round 16.5 decision from the requester

Geometric equality and alignment checks allow differences up to and including 0.5px by default. An explicit tolerance such as `same width within 2px` or `aligned top within 1px` replaces the default for that assertion. Minimum requirements such as `width at least 44px` have no implicit tolerance. The positive overlap rule for grouping remains unchanged.

### Round 16.6 decision from the requester

Within a grouping block, `first` and `last` select from the available rows, columns or members without requiring their existence. An empty selection satisfies the nested checks without evaluating them. State existence separately with `at least one "card"`. A failed lookup or ambiguous grouping remains an error.

### Round 17.1 decision from the requester

An invariant describes one UX guarantee and can involve multiple assertions. A ruleset is the sole unit for selective reuse through `follows`, even for a single guarantee. For example, `MinimumTouchTarget` can group minimum width and height. No standalone invariant reference or `satisfies` keyword is needed. Use `is similar to` for whole-design comparisons. Round 4's question about naming guarantees in diagnostics remains separate.

### Round 17.2 decision from the requester

Every available design can be referenced by `is similar to` and every ruleset it declares by `follows`. The DSL requires no export declaration and has no private definitions. Organizations control artifact distribution and access outside the DSL. Availability alone creates no obligation to apply a ruleset.

### Round 17.3 decision from the requester

An applicable `at "object"` block requires exactly one matching scroll target in the current rendered scope. Zero or multiple matches fail the build during view preparation. Assertions inside that block cannot run because the requested view was never established. The position keywords `at top` and `at bottom` require no named object lookup.

### Round 18.1 decision from the requester

The selected adapter must support the full semantics of every applicable assertion, including inherited assertions. Missing support fails the integration build. Skipping the check or substituting a weaker check is forbidden. Report the unsupported capability separately from a failed design assertion. Reject known incompatibilities before rendering where possible.

### Round 18.2 decision from the requester

Adapters must be feature complete. Protopipe supplies the shared Cucumber features for adapter conformance. Each adapter runs the same scenarios against its own technology with the same expected outcomes. For example, reuse the round 15.3 scenario where an accessible center hides a blocked edge. An adapter that reports the button as clickable fails conformance. Every adapter must pass every scenario in the adapter suite for the Protopipe version it targets, including features unused by a particular project. Skipped or pending scenarios prevent conformance. Adapters cannot opt out by declaring a subset of capabilities. The integration build safeguard from round 18.1 still applies.

### Round 18.3 decision from the requester

Each adapter owns the complete translation from DSL source to its test framework. This permits independent implementations in different programming languages without a mandatory central interpreter or shared runtime. Adapters may share libraries voluntarily. Protopipe specifies the language and expected behavior through the same versioned specification and complete Cucumber conformance suite for every adapter. A new language implementation must preserve the same observable results, including failure boundaries.

### Round 18.4 decision from the requester

A formal, language-independent grammar defines valid DSL syntax for adapters and editor plugins. Plugins can use it for completion and syntax diagnostics before rendering. Shared Cucumber features specify observable behavior. For example, the grammar distinguishes `first row` from `first "row"` and the scenarios establish what each selects. EBNF is a candidate notation. A standardized intermediate representation is deferred.

### Round 18.5 decision from the requester

Indentation defines block structure without colons or an `end` keyword. Use spaces consistently and reject tabs in indentation. Two spaces per level are the recommended formatting. Four spaces per level are also valid. A dedent must return to an enclosing indentation level. The grammar must describe these rules alongside the syntax so plugins and adapters agree on scope.

### Round 18.6 decision from the requester

Keywords are case-insensitive. Domain identifiers remain case-sensitive, including object names, rulesets, designs, scenarios, contexts and tags. For example, `Visible` and `visible` express the same assertion, while `"buyButton"` and `"BuyButton"` identify different objects. Formatters must preserve identifier case.

### Round 18.7 decision from the requester

The component publisher resolves all static references in its own contract against its dependencies and catalogs before publication. A missing ruleset in ActionBar's mobile block fails the ActionBar build even if a consuming Page targets only desktop. Rendered objects are still looked up in their instance at execution time.

BackofficePage runs all inherited checks applicable to its selected desktop contexts. A published mobile block remains untested there. Removing an unused mobile context from the integration catalog or adopting a valid ActionBar release that drops mobile support does not break the desktop integration. The Page cannot suppress applicable child checks.

### Round 18.8 decision from the requester

The browser adapter generates a CSS selector that uniquely identifies the affected rendered instance within the composition. Keep it in diagnostic metadata outside the design DSL. For example, with one grid containing three consecutive card children, `.productGrid > .productCard:nth-child(2)` identifies the second card in DOM order. Visual row ordering remains independent.

For future Storybook replay, resolve the selector within the retained revision, scenario and context. Preserve the observed scroll position. A positional selector depends on reproducing the same DOM order. When a required inner object is missing, the containing instance still provides a target.

### Round 18.9 decision from the requester

A component containing only design contracts uses the regular Protopipe component lifecycle for versioning, dependency resolution and publication. Its build validates the contracts statically without rendering a UI. Consumers can depend on a version of MobileFirst and apply its Touchbutton ruleset to their own rendered objects as in round 7.1.

### Round 18.10 decision from the requester

Keep the exception and its source on one line. The ruleset reference has the same form as in `follows`. The current spelling below repeats the source for each inline edit.

```text
Design of "ExperimentCard"
  is similar to "StrategyCard"
    except in "Touchbutton" of "MobileFirst" width at least 30px instead of 44px
    except in "Touchbutton" of "MobileFirst" height at least 30px
```

An unqualified `except` edit uses the resolved comparison. `except without "Touchbutton" of "MobileFirst"` omits the whole contribution. Round 8's conflict checks apply before rendering.

### Round 18.11 decision from the requester

[Noesis M-020](https://github.com/protopipe/noesis/blob/main/doc/07_mechanics/approved/M-020_no-experiment_without_stable-invariants.md) requires every component to define stable invariants explicitly. The design DSL is one optional way to express and verify design guarantees. Other guarantees can use their own representations. The example application already separates the [render input schema](../../services/examplefrontendapplication/contracts/cockpit-page.schema.json) from its [visual contract](../../services/examplefrontendapplication/contracts/cockpit-visual.contract.json).

A component with no design contract needs no empty DSL file. Every applicable design check on a rendered descendant remains mandatory through that component. Carry this distinction into the parent session and the ADR. Align the glossary with Noesis during design review.

### Round 18.12 decision from the requester

For the “Inherited Component Invariants” handoff, composition preserves all applicable invariants transitively across component boundaries. Each artifact owns its guarantees. The kind of invariant determines how and when to verify it. For example, a schema can validate data at handoff, while a design contract checks each rendered instance in the selected scenarios and contexts.

Under M-020, an experiment changes the selected artifact through explicit substitution. The variant's own guarantees apply wherever it is selected. The original artifact retains its guarantees wherever it remains in use. Independent requirements of the surrounding composition and guarantees of unchanged descendants remain binding in both cases. Experiment assignment alone cannot waive a check.

### Grammar review decisions from the requester

A design may compare with several templates. All applicable assertions must
hold together and contradictions are errors. Use `when "Scenario"` for
scenario filters. The language has one scenario filter spelling.

The requester confirmed that `without` may omit any assertion from a
comparison. The existing matching and scope rules apply.

The requester confirmed that an object qualifying for two separate groups
cannot be assigned uniquely. Equal spacing compares adjacent edge gaps per
visual group. Group equality compares the full measurement spread and exact
width uses the measured value. Cycles fail resolution with the reference
chain.

The requester directs row grouping to fail when selected objects overlap
in area. The draft measures this using their layout bounds. Side-by-side
objects with overlapping vertical spans can still form a row. Edge contact
is allowed. Two cards in the same CSS grid cell fail grouping before
`first` or `last` can select them.

Rounds 8 and 18.10 already establish source-qualified exceptions and matching
by scope and conditions. The nested worked example in the grammar draft
proposes spelling the target with the same selectors and conditions as in
the template.

### Decisions still needed

- **Architecture review.** Review the [EBNF draft and acceptance cross-check](../spec/design-contract-dsl.md), including token conventions. Storybook replay remains future integration work.

## Design handoff

[ADR 0020](../adr/0020-declare-design-contracts-for-component-composition.md) records the proposed decision. arc42 chapters 1, 4, 8 and 10
describe the target terminology, build boundaries and verification. The Noesis
glossary consolidation defines the shared vocabulary. M-020 remains the
governing mechanic.

For “Inherited Component Invariants”, carry forward artifact ownership,
transitive preservation across all invariant kinds, validation by invariant kind
and explicit experimental substitution. The parent session record was not
found in this repository. The handoff is recorded here.

At the round 18.12 checkpoint, the repository-pinned Cucumber Gherkin parser parsed and compiled the draft into 72 examples under 35 rules. Each rule has examples. No binding check, behavioral test or browser test has run.

## Delivery checkpoint

The [executable feature](../../tests/bdd/features/design-contract-dsl.feature)
covers the first browser adapter slices. An RFA composition checks every
rendered card against its own contract through the contractless grid. The
suite also checks a weaker parent requirement, component boundaries, required
and optional selection, minimum counts, group tolerances, named scenarios,
usage tags, lexical ruleset resolution, invalid input and visual rows.

The first focused WIP run failed on missing per-card results. The next
focused run passed both checks after the browser adapter was connected.
The weaker-parent and row-alignment examples also exposed missing support
in focused WIP runs. Completed examples now run in the standard profile.

Verification on the Cloud workspace used the installed Chromium through
`PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`. TypeScript checking passed and
`npm test` passed all 32 Node checks. The standard Cucumber run passed all
44 scenarios and 292 steps, including 17 Design Contract scenarios. Playwright
passed all 26 browser regression checks. An explicit Cockpit preview build rejected an impossible card width before
writing the preview and exported the same three scenarios with a passing
contract. Sol reviewed the implemented scope after the selector, diagnostic
and static resolution fixes.

This checkpoint covers a subset of the [language draft](../spec/design-contract-dsl.md).
Comparison templates and exceptions, column grouping and ordered selection,
interaction and scroll observations, and artifact packaging and broader
adapter conformance remain open.

### Visual groups continuation

The browser adapter now groups columns and selects the first or last group
or member in visual order. The direction comes from the shared DOM layout
container. Cucumber covers a right-to-left wrapper inside a left-to-right
component. The same-cell row failure and the empty selection semantics remain
covered.

Equal spacing uses the adjacent edge gaps in explicitly grouped rows or
columns. The area non-overlap assertion also works on ungrouped members.
Uneven spacing and overlapping area both have executable negative examples.
The current adapter requires a group axis for equal spacing. Define how an
ungrouped collection determines an axis before extending this check.

The focused column and spacing cases went from red to green. The full run
passed 32 Node and 26 Playwright tests. After the layout direction correction,
the independent review approved the grouping changes and the repeated
TypeScript and Cucumber checks passed all 53 scenarios and 353 steps.

### Comparison and exception continuation

The executable feature now covers whole-design comparisons through lexical
rulesets, multiple templates, static bounds conflicts and comparison cycles.
Root exceptions support guarded and unguarded numeric replacements, optional
source qualification, omission of supported predicates and omission of entire
ruleset contributions. The tests keep direct variant and child guarantees
active and cover two paths to the same ruleset origin.

The first focused example exposed the unsupported comparison statement and
passed after resolution was connected. The Cockpit CLI also rejected a
guarded exception expecting 44px after the template had changed to 48px.
Sol identified two false conflicts during resolution. The fixes distinguish
authoritative context combinations from selected contexts and keep a
scenario attached to its owning component when a selector enters an
ordinary part. Sol approved the corrected root-comparison scope.

At this checkpoint, numeric conflict detection covered ordinary object
selections and filters, and nested edits remained in the grammar draft.
The next checkpoint records their implementation.

The full TypeScript and build checks passed, together with 32 Node checks,
76 Cucumber scenarios and 548 steps, and 26 Playwright regressions. The
executable DSL feature contains 49 scenarios, including 23 new comparison
and exception cases.

The focused nested exception first failed on unsupported syntax. The focused
ordered conflict first failed because it reached view preparation. The final
TypeScript and build checks passed, as did 32 Node checks, 87 Cucumber scenarios
with 640 steps, and 26 Playwright regressions. The DSL feature gained 11
executable examples. Sol approved the implemented scope.

### Ruleset omission at an object path

The requester confirmed that omitting `"Touchbutton" of "MobileFirst"`
for `its "buyButton"` affects only that object path of the
comparison. The same ruleset can still apply to `cancelButton`. The examples
cover locally applied rules, a ruleset that contributes both button selectors
from the root, an independently required selector and a stale path.

The focused Cucumber example exposed the unsupported omission and passed after
the implementation. TypeScript and the build passed. The full Cucumber suite
passed 91 scenarios and 676 steps in Chromium, including four new examples.
Sol approved the scoped omission after verifying provenance and overlapping
edit handling.

### Inline exception syntax

The requester confirmed that selection comes first. Within a comparison,
mirror the target path and use one inline `except` per edit. The spelling
`except without "Touchbutton" of "MobileFirst"` beneath `its "buyButton"`
omits that contribution at the selected path. The implementation uses the
same inline form for numeric replacements and source-qualified edits.

The focused example first failed at the target path and then passed with two
inline edits under the same selector. The migrated Cucumber suite passed
93 scenarios and 690 steps, including both old-syntax rejection cases.
TypeScript and build passed. The EBNF references and delimiters passed the
structural check. Sol approved the inline parser and scope preservation.

### Scroll positions and viewport observations

The browser adapter evaluates top, bottom and named targets in a prepared
render. Scope lookup requires one rendered named target. The snapshot uses
browser-native scroll placement and restores document and nested container
offsets. Viewport predicates describe the current snapshot. Fold predicates
use the initial snapshot, with a positive-height box required for fold
classification. These checks assume stable DOM during view preparation.

The focused named jump first failed on unsupported viewport syntax. It passed
after implementation. The complete integration run passed 99 scenarios and
733 steps, after 32 Node checks. A subsequent focused Chromium run on the
reviewed revision passed all seven scroll scenarios and 51 steps, including
the final scrollbar, empty-anchor and offset-restoration checks. TypeScript
passed. Sol approved the stable-DOM scope.

### Control activation

The browser adapter observes `enabled` and `disabled` without dispatching
input or scrolling. Chromium supplies native state, including disabled
fieldset and legend behavior. The slice recognizes links and custom
controls with a supported first ARIA role token. The nearest valid
`aria-disabled` value on the control or an ancestor determines the ARIA
state. Native disabled state takes precedence. Ordinary content satisfies
neither assertion. Full-area pointer hit testing and visual visibility
are separate capabilities.

The focused activation test first failed on the unsupported predicate and
then passed. The review found and verified support for inherited ARIA state.
TypeScript, build and all 13 targeted Chromium scenarios with 99 steps passed
on the final revision. These include six activation and seven scroll
scenarios. Sol approved the implemented scope.

### Browser adapter capability errors

The parser recognizes the visibility and pointer assertions agreed in rounds
14 and 15. Full visibility uses the same assertion key for both spellings,
including comparison omissions. The safeguard from round 18 rejects an
unsupported observation when evaluation reaches an applicable rendered target.
The adapter reports the predicate, contract and resolved scenario as a
capability error, and the build returns no assertion results. Resolving
applicability at evaluation time preserves scoped selection, empty collections
and per-instance scenario selection.

The focused inherited-pointer example initially failed with a syntax error.
The visibility spelling in comparison omissions initially failed to match
the canonical assertion. A shared normalizer fixed both paths. Sol approved
the corrected revision after 23 direct checks. Browser visibility and
full-area pointer observation remain open. Bounding boxes omit paint
occlusion, and sampled pointer hit tests can miss blocked areas.

TypeScript, the workspace build, 32 Node tests and the complete Cucumber
run passed. The Chromium run executed 112 scenarios and 832 steps,
including six new capability scenarios.

### Chromium visibility in rectangular layouts

Chromium computes the clip rectangle with an expanded intersection-observer
root, preserving the layout and scroll positions. The adapter uses browser
paint order and the union of known opaque rectangular covers to classify
full, partial and absent visibility. It treats a transparent unpainted
overlay independently from its pointer behavior. The observation rejects
ambiguous paint, including generated layers, nonrectangular clipping,
ambiguous fractional covers and partial exposure that does not establish
visible paint on the exposed part of the target.

The first browser run exposed an injected TypeScript transform helper in the
serialized observer. The corrected callback ran in Chromium. Sol verified
30 visibility cases and five scroll restoration probes. The focused build
and regression run passed 26 Cucumber scenarios and 191 steps.
The final type check and all eight focused visibility scenarios with 55
steps passed after the text-exposure regression was added.

### Full pointer coverage for rectangular controls

The Chromium adapter checks the control's activation state, the full
interaction rectangle, the prepared viewport and browser clipping. It rules
out competing receivers before accepting the entire rectangle. It can also
disprove full coverage with one native hit on a foreign receiver. The test
never dispatches mouse, pointer or click events. A reachable center with an
intercepted edge fails. A transparent element can intercept input, and an
opaque element with pointer events disabled can leave input reachable.

The adapter keeps its capability error for unresolved interference or hit
geometry. The independent review reproduced SVG strokes outside the SVG box,
hidden SVG shapes that explicitly accept input, and interactive descendants
that can receive input independently. The final code avoids certifying
coverage in those cases. A Chromium hit on an adjacent element counts as
blocking even when fractional hit rounding puts the tested point just
inside the target's layout edge.

The intermediate regression run passed 33 Cucumber scenarios and 243
steps. The focused command-level checks passed ten Chromium cases. Sol
verified 21 direct Chromium cases on the pointer slice.
The final build, type check, 32 Node tests and full Chromium Cucumber run
passed. The Cucumber run executed 128 scenarios and 945 steps.

### Retained failure replay

The build can retain a failed static view with its rendered HTML, assets,
viewport, scenario, context, instance selector and scroll landing. The report
uses the configured Storybook base URL. The replay route reads a digest-keyed
recording independent of current catalog output or author-created revisions.
It verifies the retained bytes and restores the landing before outlining the
affected instance. Builds use the same authored preview bytes for the browser
and the recording. A CI installation must make the recording available to
the Storybook server that receives the link.

Playwright exercised the route in desktop and mobile projects through a CI
path prefix. Both opened and reloaded the recorded viewport and landing,
confirmed the instance marker and refused a changed asset. Sol independently
verified nested scroll restoration, named landing and invalid recording
diagnostics against this static replay scope.

### Selected component contracts and reference adapter scope

The requester confirmed Playwright as the reference implementation for this
delivery. The executable Cucumber scenarios verify that implementation.
The grammar remains independent of the test framework.

For the Cockpit reference, the compiler's selected tree supplies each optional
`index.design`. Chromium validates the declared root for each rendered RFA,
including transitive children. An equal number of matching class names elsewhere
in the page cannot substitute for the actual RFA roots. Preview and artifact
builds run this gate before exporting. Component archives identify the
checksummed design file separately from the versioned RFA identity. The tooling
can read verified contracts from a consumer's explicit archive selection.

The focused suite covers discovery without CLI flags, a versioned archive and
the equal-frequency parent/child scope regression. The malformed source and
manifest probes verify failure before publication and compatibility with
archives without design contracts. Sol independently verified the actual
Cockpit roots across its three states and two viewports.

### Pixel-aligned motion and clipped SVG at the interaction boundary

Chromium can verify pure translations aligned to CSS and device pixels.
A disjoint SVG with a clipped, pixel-aligned outer viewport cannot obscure
or intercept the control even if one of its paths has a wide stroke. A
fractional transform can paint outside the reported layout edge. Reproduced
SVG and HTML cases keep the capability error where that fringe could affect
visibility. Pointer input remains a separate observation.

Sol verified 15 Chromium cases using rendered pixel comparisons and native
hit tests. The regression feature includes integer translation, a disjoint
clipped SVG and ambiguous fractional paint from both SVG and HTML.
The complete Chromium Cucumber run passed 135 scenarios and 986 steps.
The build, TypeScript check and 34 Node tests passed.
