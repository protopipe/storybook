# ADR 0009: Build Cockpit as a Pure Page RFA with a Rendering Data Contract

## Status

Accepted for the first MVP slice.

## Context

The existing Cockpit build copied static prototype HTML for every mock state,
so state-specific data was not rendered. The architecture session selected a
first increment treating the whole page as an RFA before introducing IFA events
or independently replaceable child artifacts.

## Decision

Compile the existing Handlebars page and its internal partial into one
self-contained JavaScript RFA using the concrete Composer callable convention:
`render(context, partials) -> html`, with presentation data at `context.data`.
Embed the template runtime; do not require browser globals or Node dependencies
from the render host. Keep preview state selection outside the pure RFA.

Describe the presentation DTO with JSON Schema Draft 7 and validate resolved
fixtures using Ajv 8 during the Node build. This explicitly positions Ajv as a
build/test validator, not a production browser dependency. Export the schema,
examples, Composer registration bodies and a consumer-contract candidate.
No backend endpoint, async contract or provider verification is inferred.

Use the same Compose frontend entrypoint locally and in CI. Keep the old root
HTML as a reference; render published states from the template and fixture data.

## Consequences

Static publication works without Composer or a backend. Each named state is
validated and rendered. Internal Handlebars partials are not yet independently
replaceable RFAs; decomposition requires a later adapter preserving Composer
include semantics. The contract is a presentation DTO, not a final domain API.
Event mediation and IFA behavior remain out of scope for this slice.
