# Frontend runtime

The runtime owns the rendering ABI types, host and browser registration API.
Storybook serves a single browser adapter at `/runtime/protopipe-abi.js`.
Component builds use the same host for static rendering. RFA registration
records and scripts are distributed in component archives.
