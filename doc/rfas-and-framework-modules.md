# RFAs and framework modules

Start with what another team needs to use. If they need the complete Page,
publish the Page alone. If they need to place a chart on their own Page or
replace it independently in an experiment, give the chart its own Protopipe
identity. The rest of your implementation can stay private.

## Decide what to expose

| What does the consumer need? | What should the team provide? |
| --- | --- |
| A helper, layout or widget used only within the team's implementation | Keep it as a private framework module. It can be reused across your Pages without a Protopipe ID. |
| A complete screen with one owner | Expose a Page with its input contract and example states. Its internal modules need no separate catalog entries or render functions. |
| A UI component that other teams can render or substitute independently | Expose a component with its own ID and input contract. Include it through the Protopipe frontend ABI. |

Then choose the behavior for each exposed unit, including a Page.

- A **Render Function Artifact (RFA)** turns supplied data into HTML
  deterministically. Use it for a chart that displays the supplied series.
- An **Interactive Function Artifact (IFA)** also participates in the host's
  event lifecycle. Use this model for a chart that subscribes to updates or
  publishes a selection. Storybook's current runtime supports RFA rendering.
  IFA execution is planned.

## Use a component across frameworks

Teams choose their source framework. A build adapter translates supported
source constructs into an RFA. Consumers depend on its data contract and the
Protopipe frontend application binary interface (ABI), so they can use the
result without importing the producer's framework or loading its runtime.

For example, a team could author a chart in Handlebars. A React or Angular
host with a compatible adapter could pass the series to the compiled chart
and display the returned HTML. The host handles integration with its own
rendering lifecycle. The chart remains a pure function.

The current [compiler](../services/frontend-tooling/README.md) supports a
subset of Handlebars and pure React TSX. The [React bridge](../services/frontend-runtime/README.md)
renders registered inline RFAs. Angular integration remains hypothetical.

Within a parent RFA, delegate an independently addressable chart to the host.

```js
function render(context, partials) {
  return partials.include('organisms/trend/v1', { ...context, data: context.data.chart });
}
```

The host resolves the child ID and any replacement. For repeated children,
pass the instance index as the third argument so the host can replace one
instance. A private module needs no such lookup.

## Apply Atomic Design to artifact includes

The intended rule is to validate each parent and child by their declared
Atomic Design levels. It applies to Protopipe includes, independently of how
a team organizes private framework imports. A Page can render on its own.
Teams need no intermediate components just to fill every level.

For example, a Molecule can group status Atoms, an Organism can combine
those Molecules into a panel, and a Page can place the panel in a Template
slot. An Atom that includes the whole Page would reverse that dependency.

**Current enforcement is partial.** Packaging checks that the declared level
is Atom, Molecule, Organism, Template or Page. The compiler checks the include
tree for missing children, unsafe paths and cycles. A complete list of allowed
parent–child pairs and its enforcement are still open. In particular, the
current Cockpit Page includes Organisms directly, and its strategy-card
Organism includes the trend Organism.

## Read the Cockpit example

The [Cockpit build](../services/examplefrontendapplication/src/build/cockpit.ts)
lists only the Page in the catalog. Its preview registers five RFAs. The Page
includes the strategy card and trend chart as well as a React status row.
Each status row includes a Handlebars status value.
Distribution builds package each RFA separately and pin child IDs. A team
that wants only the Page to be replaceable can keep all widgets private
and compile their rendering into the Page.

See [the rendering and interaction contracts](arc42/08-cross-cutting-concepts.md)
and [ADR 0015](adr/0015-compile-rfas-to-a-framework-neutral-rendering-abi.md).
