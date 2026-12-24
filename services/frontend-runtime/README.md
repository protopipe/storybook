# Frontend runtime

The runtime owns the rendering ABI types, host and browser registration API.
Storybook serves a single browser adapter at `/runtime/protopipe-abi.js`.
Component builds use the same host for static rendering. RFA registration
records and scripts are distributed in component archives.

## Native React preview

Import `RfaHost` and `Rfa` from the optional `@protopipe/frontend-runtime/react`
entry point. Pass a host with registered children to the provider.

```tsx
<RfaHost.Provider value={abi}>
  <Rfa id="atoms/status-value/v1" data={{ value: '4 / 5' }} />
</RfaHost.Provider>
```

Each native call starts a render at the requested ID. The bridge inserts the
result into a span, so use it only for trusted RFAs that produce inline HTML
and escape untrusted input. It does not sanitize HTML. The compiled TSX path
uses the enclosing host's include operation and adds no wrapper.
