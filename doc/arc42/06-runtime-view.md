# 06 Runtime View

Status: intended flows unless explicitly marked as current implementation.

## 6.1 Local component development

1. A developer edits templates, styles, interactive behavior and named scenarios.
2. Build orchestration compiles compatible artifacts and static mock states.
3. The local story runtime loads an initial state and injects the mock adapter.
4. A user action emits an interaction event; the runner checks expected output.
5. The simulator supplies the scenario's correlated response/business event.
6. Subscribing IFAs update; the runner checks component and composed UI outcomes.
7. The same scenarios are rerun in CI and produce traceable contract candidates.

The workflow must support working without production services. Compose is the
shared orchestration contract for local/CI integration dependencies; exact
event integration profiles are not yet implemented. The first pure Cockpit
RFA build and tests use Compose profile `frontend`, service `test-frontend`;
this does not execute the target event flow above.

## 6.2 Static story execution

The browser fetches HTML, JavaScript, fixtures and assets from static hosting.
The scenario runner connects component events to declared mock reactions. A
transition either updates IFAs through events or navigates to a generated state
page. A page navigation must preserve intended story context explicitly; exact
serialization is open. No live backend request is required.

This is simulation, not proof of real asynchronous delivery. Story progression
must not be implemented inside reusable component templates.

## 6.3 Lab activation and leaving

1. User selects a saved Lab or opens its revision-specific deeplink.
2. Storybook resolves the immutable configuration and required artifacts/data.
3. Missing configuration or dependencies produces “This Lab no longer exists.”
4. Otherwise Storybook activates its experiment selections for this user only,
   applies reference namespace rules and displays the Lab banner.
5. Leaving clears Lab-specific activation and returns to the current default.

A static runtime applies compatible experiment semantics through its browser
adapter. An isolated integration preview uses regular Composer configuration
and assignment cookies. The production Composer never receives Lab metadata.

## 6.4 Real integration path

Composer renders the initial page using effective configuration. Interactive
code sends an event envelope through its real messaging adapter to Message
Bridge; backend providers process it and return events through the configured
transport. IFAs reconcile state from those events.

Current code implements HTTP interaction-event publishing to RabbitMQ and a
worker mock. Browser dispatch, polling responses and the full round trip are
not complete in the inspected Composer revision. See [chapter 8](08-cross-cutting-concepts.md).

## 6.5 Contract verification path

A component scenario produces an expectation and representative examples.
Contract export records schemas/constraints and traceability, not only observed
payloads. Provider verification checks the actual service against those
expectations. Composition scenarios additionally assert relationships among
component reactions. Publication and production deployment policy must use
explicit verification evidence; the exact compatibility gate remains open.
