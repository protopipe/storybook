# Getting started with design contracts

The Cockpit integration build executes design contracts with Playwright.
The context catalog and additional language examples below illustrate the
broader design.

**Use tests to strengthen the design.** Start with a few guarantees that
protect important user tasks. Leave room to explore layouts in the Lab.
Before adding a check, ask what would go wrong for a user if it failed.

In Cockpit, put one `index.design` beside the component's `index.hbs` or
`index.tsx`. Give the component one rendered root bearing the class named
in `Design of`. For example, the `status-value` atom can declare
`font size at least 12px` if its root carries the `status-value` class.
The page build collects these files throughout the selected component tree.
It checks each rendered instance in the page's named scenarios and contexts
before exporting the preview or packaging a release.

## Start with the people using the application

Before writing a component contract, pick a task and observe how people perform it.
Which devices and input methods do they use? How much space does the application
actually occupy? Record any assumptions that still need checking with users.

For example, a back-office clerk might review a queue full screen, then put the
application beside an invoice to compare amounts. One desktop supports both
workflows. Testing only at the full screen width would miss the second one.

## Keep devices and contexts separate

We recommend keeping device profiles and usage contexts in separate, reusable
artifacts with their own versions. A **device** describes the equipment and input
methods. A **context** references a device and describes how someone uses it.
Teams can add a new working arrangement without duplicating the device profile.

The following examples use illustrative dimensions and draft syntax.

```text
Device "Office Desktop"
  screen 1920px by 1080px
  input mouse, keyboard
```

| Task | Context | Device | Browser viewport | Tags |
| --- | --- | --- | --- | --- |
| Review the queue | Desktop Fullscreen | Office Desktop | 1920 × 1080 | desktop, fullscreen |
| Compare an invoice | Desktop with Splitview | Office Desktop | 960 × 1080 | desktop, compact, splitview |

## Choose contexts for a Page

If a design system supplies a device and context catalog, start by comparing
its examples with the tasks you observed. A back-office Page could select the
two desktop contexts above and leave phone contexts for other Pages.

Document what each tag means to the people using the product. For example,
`compact` can describe limited space and `dense` can describe closely spaced
controls. A full-screen queue can be dense even when space is plentiful.
Check these meanings when combining catalogs from different teams.

Declare tags on contexts. The component build checks each tag against the
available catalogs. For example, if the catalogs declare only `mobile` and
`desktop`, then `on moblie` is a build error. Matching names identify the
same tag across catalogs. There are no aliases, so `phone` and `mobile`
remain distinct even when both describe the same device.

## Keep the test data in the scenario

Create a scenario called “Invoice with 100 line items”. Give it the invoice
data, including a long outstanding amount. Render that same scenario in
Desktop Fullscreen and Desktop with Splitview. The invoice stays the same,
so you can see how the available space affects the layout. A story can
connect this scenario to another one, such as “Invoice approved”.

## Override a child component's test data

A Page scenario can select the “Selected” scenario for an invoice card and
supply a different invoice number or amount for that instance.

> [!WARNING]
> Keep overrides consistent with the child scenario. Setting `selected` to
> `false` while choosing “Selected” still runs the checks for a selected card.
> If you want an unselected card, choose the corresponding scenario. A service
> may accept either value, so a passing provider contract test can miss this
> mismatch.

## Apply a requirement to the relevant contexts

Suppose clerks need to read the outstanding amount without scrolling sideways
while comparing invoices. A first contract could express the layout requirement
like this.

```text
Design of "InvoiceSummary"
  on compact
    no horizontal overflow
```

The composition selects the contexts and scenarios to exercise. This rule applies
to every selected context tagged `compact`, including Desktop with Splitview.
Try a long amount in that context. If it extends the summary beyond the
available width, the compact check should fail even if the full-screen view fits.

A reusable component can also carry rules for `mobile`. A desktop-only
composition leaves those checks untested. The result says nothing about
whether the component works on a phone.

## Turn a late regression into an earlier check

Suppose a shopper follows a link to the product details on a phone. A sticky
banner covers the purchase button at that position. Reproduce the issue in
the Lab and record the revision, scenario, context and scroll target.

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

Check that the failing revision exposes the problem, then verify the fix
with the same inputs. Keep the check in the Page contract so the next
integration can catch a recurrence. This leaves teams free to change the
banner's dimensions and placement. The check covers this scroll position
only.

## Reopen a failed check

```text
ProductPage › buyButton is not clickable.
```

The Cockpit build includes a link to the retained view. Open it in Storybook
to recover the checked viewport, scenario and scroll landing. In CI, set
`STORYBOOK_BASE_URL` to the shared Storybook address and make the recordings
available in its replay directory. [Storybook replay setup](../services/storybook/README.md#replaying-design-contract-failures)

## Require an object when its absence matters

If a loaded invoice must offer at least one action, say so explicitly.

```text
Design of "InvoiceSummary"
  when "Invoice ready"
    at least one "action"
    each "action"
      height at least 44px
```

The height check alone passes when no actions appear. Check the spelling
of object names against the template during review. A typo such as
`each "acton"` can also match nothing, even if the separate count for
`"action"` passes.
