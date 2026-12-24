# ADR 0017 — Address CDN resources by asset type and component ID

## Status

Proposed for implementation.

## Decision

Publish static assets using the full versioned component ID.

- CSS uses cdn/css/<component-id>.css.
- Browser JavaScript uses cdn/js/<component-id>.js.
- Images use cdn/images/<component-id>/<asset-path>.
- Fonts and other media use cdn/fonts/ and cdn/media/ with the same layout.

Retain separate executable RFA packages. The CDN collects published assets
from all packages and preserves their immutable URLs across publications.
Each package declares its resources. Build-time resource references must
resolve against the published layout. The consuming host uses the resources
associated with the selected RFAs and can deduplicate identical URLs.

## Consequences

This supersedes the URL layout in ADR 0014. Its package separation, integrity
verification and retention decisions still apply. Already published URLs
require compatibility during migration. New versions receive new URLs and
can be cached independently.
