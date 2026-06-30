# Protopipe Cockpit

This folder contains a prototype frontend for the Protopipe Executive Cockpit.

## Goal

- Develop the cockpit as an independent frontend project under `services/cockpit`.
- Keep a complete UI prototype layout that can later be decomposed into modular RFAs.
- Render multiple HTML variants per page and state, ready for consumption by Storybook.

## Folder Structure

```
src/
  pages/
    cockpit/
      index.hbs                  # Cockpit page template
      data/
        default.json             # Base page mockdata
        market-pressure.json     # State variant override
        growth-acceleration.json # State variant override
  atoms/
    <component-name>/
      v1/
        index.hbs                # Atomic component template
        data/
          default.json           # Optional mockdata for atom
  molecules/
    <component-name>/
      v1/
        index.hbs
        data/
          default.json
  organisms/
    <component-name>/
      v1/
        index.hbs
        data/
          default.json           # Optional mockdata for organism
dist/
  cockpit/
    default.html
    market-pressure.html
    growth-acceleration.html
```

## Usage

Render a page with a specific state:

```bash
node render.js --page cockpit --state default
node render.js --page cockpit --state market-pressure
node render.js --page cockpit --state growth-acceleration
```

Render all states for a page:

```bash
node render.js --page cockpit
```

Render all pages and all states:

```bash
node render.js
```

Output files are generated to `dist/<page>/<state>.html`.

Handlebars partials are also compiled into ABI-wrapped JS bundles and copied into `dist/<page>/assets/` alongside the HTML output.

This repository ignores `dist/` and `node_modules/` because they are generated and local dependencies.

## Mockdata Convention

Page mockdata is organized in `src/pages/<page>/data/`:

- `default.json`: Base page data structure
- `<state>.json`: State-specific overrides merged on top of default

Partials can optionally define their own mockdata in `src/<type>/<name>/<version>/data/default.json`, but it is not required.

Page mockdata should include a top-level `partials` object that maps partial names to their mockdata:

```json
{
  "title": "Page Title",
  "partials": {
    "organisms/strategy-card/v1": { ... },
    "molecules/card-header/v1": { ... }
  },
  "strategies": [ ... ]
}
```

Template usage:

```handlebars
{{#each strategies}}
  {{> "organisms/strategy-card/v1" (merge . (lookup partials "organisms/strategy-card/v1"))}}
{{/each}}
```

The `merge` helper deep-merges the partial mockdata with the current data context.

## Watch Mode

Start a development server with automatic re-renders:

```bash
node render.js --page cockpit --state default --watch
```

## Next Steps

- Add more states and pages
- Define REST service mockdata for dynamic data
- Integrate with Storybook service for automated story generation
- Build test specs for variant combinations
