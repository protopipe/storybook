# Design Contract DSL grammar draft

[EBNF](design-contract-dsl.ebnf) · [ADR 0020](../adr/0020-declare-design-contracts-for-component-composition.md) · [Grill record](../grill/design-contract-dsl.md) · [Cucumber draft](../features/design-contract-dsl.md)

The grammar covers component design files. Scenario data, device and context
catalogs, artifact dependencies, experiment selection and CSS mappings are
supplied by the surrounding system. One design file has one primary object.
A component without a design contract can omit the file.

## Lexical rules

The EBNF uses quoted literal tokens, comma for sequence, pipe for alternatives,
brackets for optional parts and braces for repetition. Uppercase names are tokens.

- Normalize LF and CRLF to line breaks. Ignore blank lines for block structure.
  Each nonblank line ends with an EOL token, including the last line without
  a physical terminator. The first content line begins at column one.
- Count leading spaces. A greater indentation opens a level with INDENT.
  A smaller indentation emits one DEDENT per closed level and must land on
  a previously open level. End of input closes remaining levels before EOF.
  Tabs in indentation are invalid. Two spaces per level are recommended.
  The grammar determines where an indentation increase can open a block.
- Match complete keyword tokens case-insensitively using ASCII case folding.
  Match names, including context tags, with exact case. Separate successive
  words by horizontal spaces. At `on`, read a TAG as a name token even
  when it spells a keyword.
- Draft token forms use `[0-9]+` for INTEGER,
  `[0-9]+(\.[0-9]+)?px` for LENGTH and
  `[A-Za-z][A-Za-z0-9_-]*` for TAG. Read a length such as `44px` as one
  token. The provisional unit spelling is `px`.
- A QUOTED_NAME is a nonempty single-line name between double quotes.
  Preserve the content and its case. The draft reserves escapes and comments
  for a later decision. Report an unclosed quote at the originating line.

## Contextual constraints

- A ruleset resolves unqualified references within its declaring design. An
  application supplies the object scope. Use `follows` for one object and
  prefer `follow` with `each`. The draft accepts both application keywords. An `all` block evaluates group properties.
- `when "Scenario"` selects by the instance's scenario name. `on tag`
  selects every chosen usage context with that exact tag. Nested filters
  intersect. Publishers resolve static references before publication.
- For `grouped by row`, fail grouping if two selected objects' layout
  bounds have a positive-area intersection. Report the overlapping objects.
  Selections and assertions inside the failed grouping remain unevaluated.
  Edge contact has zero area. Side-by-side objects can share a row when their
  vertical spans overlap. Each object still requires unique row membership.
- For `first row` and `last column`, the axis must match the enclosing
  grouping axis. A quoted name selects a member. A bare axis selects a
  group. At the grouping level a member selection is applied in every group.
  Inside a selected group it is applied to that group alone. If members share
  the selected visual edge, apply the nested checks to every tied member.
  Each member must satisfy the checks. Member selection is independent of DOM
  and stacking order. Unique assignment of each member to a group remains a
  separate requirement.
- An `at` block prepares a view. A named scroll target must resolve exactly
  once in the current scope. The runner evaluates checks at the resulting
  position. Fold checks use the initial viewport. Viewport checks use the
  current viewport.
- Resolve exceptions against the same template before applying the edits.
  Match the predicate and its application scope and conditions. A qualified
  edit limits matching to the given source. An optional old value guards the
  replacement. Reject stale or ambiguous matches and remaining requirements
  that prevent the stated deviation. Direct applications and contracts
  inherited from rendered components keep their own guarantees.
- Cardinality failures, geometric comparisons, user interaction observations
  and diagnostic behavior are specified in the acceptance draft. For
  example, an empty grouping passes a nested selection, and a valid mobile
  rule can be untested in a desktop-only composition.

## Worked contract

```text
Design of "ProductPage"
  when "Product available"
    on mobile
      at "productDetails"
        its "buyButton"
          visible
          in viewport
          clickable
```

The quoted scenario name, bare tag and quoted scroll target each identify a
different part of the prepared view. The button lookup is required and scoped
to the Page. At that view, the full pointer interaction area must be reachable.

## Open grammar choices

| Topic | Position in this draft |
| --- | --- |
| Token conventions | ASCII keywords and tags, decimal spelling, count words, nonempty blocks and the quote rules remain draft choices. Review escapes, comments and file naming before publishing a version. |

### Scenario spelling and multiple templates

`when "Scenario"` is the scenario filter.

Each comparison contributes its resolved requirements after its own exceptions.
When the build supplies a publisher catalog of context combinations, compare
conditional numeric requirements in the combinations where they can apply
together. A scenario filter within an ordinary part uses its owning component's
scenario. Entering a registered component changes the scenario scope.
All applicable assertions must be satisfied together. A contradiction blocks
the contract. Separate scopes or mutually exclusive conditions can carry
different requirements. The order of comparisons grants no precedence.

### Omitting assertions from a comparison

Write one `except` per edit. Use `except without` and the predicate key
to remove an assertion, for example `except without clickable` or
`except without same width`. For a replacement, write
`except width at least 30px instead of 44px`. Put the optional source
qualifier before the change on the same line. Use `minimum width`,
`maximum width` and `exact width` to distinguish numeric forms, and
`minimum count of "card"`
to target an explicit cardinality assertion. When an assertion has a
parameter such as a length or tolerance, the key identifies the assertion
kind independently of that parameter. Equivalent spellings such as
`visible` and `fully visible` refer to the same predicate. Existing
stale and ambiguous match checks apply. Omitting an assertion affects only
the referenced comparison. Required object selections, direct ruleset
applications and inherited component contracts retain their own semantics.

### Nested exception targeting

Start with the same object selectors and conditions as in the template.
Under that path, each line starts with `except` and specifies one edit.
An `in` qualifier on that line identifies the source ruleset. The example
edits the mobile minimum width for the button. The same ruleset can also
contribute a separate minimum width on desktop.

```text
Design of "ExperimentCard"
  is similar to "StrategyCard"
    on mobile
      its "buyButton"
        except in "Touchbutton" of "MobileFirst" width at least 30px instead of 44px
```

The outcome is mobile at least 30px and desktop at least 44px. Repeat the
template's block path in the same nesting order, including grouping and
ordered selections if present. A missing object path, condition or predicate
produces a stale exception error at contract resolution. Omitting the last
measurement under `its` still requires the object to be present.

Omit a complete ruleset contribution at a mirrored target path with
`except without "Ruleset" of "Design"`. Under `its "buyButton"`,
the omission applies to `buyButton` in that comparison. The same ruleset
can still apply to `cancelButton`. The template's own required selector and
independent assertions stay active. If the omitted ruleset contributed the
selector itself, that contribution is removed at the targeted path. A stale
path fails resolution.

### Static conflicts in ordered selections

Two incompatible bounds on the same ordered target fail resolution before
rendering. A bound on the first card in every row can also conflict with a
bound on the first card in the first row. Opposite edges may select the same
object in a one-member group. When the geometry determines whether two
selections coincide, both assertions run against the rendered view.


## Acceptance cross-check

The following table follows the order of the 44 rules in the Cucumber draft.
An outline row counts as one example. The syntax column points to productions
or lexical rules. The remaining outcome is checked at binding, rendering,
build integration or conformance time.

| Cucumber rule | Examples | Grammar or behavior |
| --- | ---: | --- |
| Every rendered instance retains its own contract through all parents | 2 | Object checks via `selector` and `measurement`. Transitive application and an independent parent requirement belong to build integration. |
| A nested component starts a new lookup scope | 3 | `its` expresses exactly one. Nested `each` blocks enter each explicit child scope. Quoted names distinguish clusters from cluster. |
| Cardinality and comparisons have independent outcomes | 4 | `count_check`, `optional`, `each` and `collection` keep cardinality and measurements independent. |
| Rulesets apply explicitly and resolve internal names where declared | 2 | `ruleset`, `application` and qualified references. Lexical resolution determines which Spacing applies. |
| A comparison exception changes only its matching requirement | 6 | `comparison` and numeric `replacement` cover short and guarded forms. Resolution distinguishes stale, ambiguous, duplicate and blocked edits. |
| Omissions apply only to the comparison and preserve independent guarantees | 3 | `omission` covers predicate and ruleset omissions. Resolution accounts for independent contributions and repeated inclusion paths. |
| Context tags apply across catalogs within the Page selection | 2 | `on` takes a bare tag. Catalog lookup and Page selection are binding and integration behavior. |
| Each child scenario selects its own checks in a shared usage context | 1 | `when` selects a named scenario. Page-to-child selection and data override are composition inputs. |
| Clickability requires an enabled control that can receive pointer input | 2 | `visibility` and `interaction` express separate requirements. The runner observes pointer interception. |
| Clickability is checked without corrective scrolling | 2 | `condition` covers an explicit scroll view. A check without it uses the prepared current view. |
| Clickability requires the entire intended interaction area | 1 | `clickable` requires the whole intended interaction area. The center-only example constrains adapter measurement. |
| Visible and fully visible require the same complete view of an object | 2 | `visible` and `fully visible` are synonyms. `partially visible` is a distinct predicate. |
| Viewport checks use the current view and fold checks use the initial view | 3 | `viewport` and `fold` are separate productions with distinct measurement references. |
| Scroll checks cover only the positions requested by the contract | 1 | Use separate `at top` and `at bottom` blocks. Intermediate positions remain outside the requested views. |
| Each visual row follows its reading direction | 2 | `edge`, a quoted name and a grouping block select a member per group. Reading direction is runtime input. |
| Visual rows use vertical overlap within the selected scope | 2 | `grouping` scopes its selected cards. Qualifying overlap and alignment are separate runtime checks. |
| Each selected card must belong to exactly one visual row | 1 | `grouping` parses a grouping request. Ambiguous membership fails while building the groups. |
| Any positive overlap along the grouping axis counts | 2 | `axis` selects the overlap dimension. The threshold and edge-touch outcome are runtime semantics. |
| Geometric equality allows a tolerance while minimum requirements remain strict | 5 | `collective` accepts `within` and `measurement` accepts a strict lower bound. Numeric precision and default tolerance are semantic. |
| First and last selections carry no existence requirement | 2 | An `edge` selection carries no existence requirement. `count_check` expresses a separate minimum. |
| A ruleset can expose a single guarantee with several assertions | 1 | `ruleset` groups the two measurements and `application` selects just that guarantee. |
| Available designs and their rulesets can be referenced without export declarations | 1 | `ruleset_reference` and `comparison` use available artifacts. Export and access behavior belong to integration. |
| A named scroll target must resolve exactly once in scope | 2 | `scroll_target` accepts a quoted name. Zero and multiple hits fail view preparation. |
| An adapter must support every applicable assertion in full | 1 | `clickable` has one syntax and meaning. Adapter capability failure is a build error. |
| Adapter conformance requires the complete Protopipe adapter feature suite | 2 | Versioned conformance and skipped scenarios belong to the adapter suite. |
| Independent adapters can translate the same contract in different languages | 1 | `collective` is shared syntax. The same tolerance is required across independently implemented adapters. |
| Plugins and adapters share the same syntax for a language version | 1 | The missing closing quote is a lexical error on line 2. |
| Indentation determines the scope of nested checks | 2 | The four-space fixture has a valid dedent. The three-space dedent fixture fails on line 4. |
| Keyword case is flexible and identifier case is significant | 2 | Case folding applies to keyword tokens. A differently cased quoted name fails lookup. |
| Publishers validate their own contracts and consumers check selected contexts | 3 | `on` and `application` are statically valid constructs. Publisher resolution and consumer coverage have separate outcomes. |
| Browser diagnostics distinguish repeated instances with CSS selectors | 1 | CSS selectors are diagnostic metadata supplied by the browser adapter. |
| Design-only components use the regular component lifecycle | 2 | A file can contain only ruleset declarations. Publishing and dependency resolution are build behavior. |
| A qualified exception targets one ruleset in a comparison | 2 | `exception` with `in` accepts the shared fixture. Conflicts with Accessibility are resolution failures. |
| A component can define stable invariants without a design contract | 1 | A component can omit the design file. Data schema validation belongs to its own contract. |
| An experiment preserves the guarantees of each selected artifact and its composition | 2 | Experiment assignment and preservation of other guarantees belong to artifact selection and integration. |
| A design can combine compatible comparison templates | 4 | Repeated comparison statements retain jointly applicable requirements. |
| When selects the named scenario of the scoped instance | 1 | A scenario filter binds to the object scope in which it appears. |
| A nested exception affects only the matching application of its source | 3 | The mirrored selectors and filters identify the intended source application. |
| Reference cycles are reported before rendering | 3 | An active reference cycle fails before rendering and names the chain. |
| Ambiguous overlapping groups fail before collective assertions | 3 | A bridging span qualifies for both groups and fails unique assignment. The collective check remains unevaluated. |
| Row grouping rejects objects whose layout bounds overlap in area | 2 | Cards in the same CSS grid cell fail grouping. Edge contact is valid. |
| Equal spacing compares consecutive edge gaps within each group | 8 | Spacing measures adjacent edges per visual group. |
| Equality tolerances apply to the full spread of measurements | 5 | Group equality compares the full spread. Exact width uses the measured value. |
| Any assertion can be omitted from a template comparison | 2 | `predicate_key` covers observation, measurement, count and collective predicates. |

The original Cucumber draft includes four literal DSL fixtures. The syntax review
accepts the valid dedent and the qualified exception background. It rejects
the unclosed quote and the misaligned dedent. The grammar review adds literal fixtures for multiple comparisons, child
scenario filters and nested exception targeting. Other rules still express
some or all of their contract inputs in prose. The table traces that prose to
the relevant productions and behavior. The Gherkin parser verified the
examples and their counts. DSL syntax was reviewed by inspection. The
discovery draft has 103 examples. The executable feature records the
implemented cases and their verification.

Before promoting the feature, turn representative prose inputs into literal
contract fixtures and add positive and negative cases for the lexical choices
and contextual constraints. Keep build and adapter behavior in the acceptance
suite alongside syntax coverage.
